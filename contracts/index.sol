// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title StellarVoteCore — FHEVM 0.9 compliant voting contract
contract StellarVoteCore is ZamaEthereumConfig {
    struct Proposal {
        string title;
        string description;
        string[] choices;
        uint64 startTimestamp;
        uint64 endTimestamp;
        address creator;
        bool resultsRevealed;
    }

    struct RevealedResults {
        uint256 proposalId;
        uint32[] tallies;
        bytes cleartexts;
        bytes decryptionProof;
        uint64 revealTime;
    }

    event ProposalInitiated(
        uint256 indexed proposalId,
        address indexed creator,
        string title,
        uint64 startTimestamp,
        uint64 endTimestamp
    );
    event BallotSubmitted(uint256 indexed proposalId, address indexed participant, uint256 choiceIndex);
    event TallyRevealRequested(uint256 indexed proposalId, bytes32[] handles);
    event ResultsPublished(uint256 indexed proposalId, uint32[] tallies, bytes decryptionProof);

    uint256 private _proposalCounter;
    mapping(uint256 => Proposal) private _proposals;
    mapping(uint256 => euint32[]) private _encryptedTallies;
    mapping(uint256 => mapping(address => uint32)) private _participantVoteCount;
    mapping(uint256 => uint32) private _maxVotesPerParticipant;
    mapping(uint256 => RevealedResults) private _revealedResults;
    mapping(uint256 => bytes32[]) private _pendingRevealHandles;

    modifier proposalExists(uint256 proposalId) {
        require(bytes(_proposals[proposalId].title).length != 0, "proposal does not exist");
        _;
    }

    function initializeProposal(
        string memory title,
        string memory description,
        string[] memory choices,
        uint64 startTimestamp,
        uint64 endTimestamp,
        uint32 maxVotesPerUser
    ) external returns (uint256 proposalId) {
        require(bytes(title).length > 0, "title cannot be empty");
        require(choices.length >= 2, "minimum 2 choices required");
        require(endTimestamp > startTimestamp && endTimestamp > block.timestamp, "invalid time range");

        _proposalCounter += 1;
        proposalId = _proposalCounter;

        Proposal storage proposal = _proposals[proposalId];
        proposal.title = title;
        proposal.description = description;
        proposal.choices = choices;
        proposal.startTimestamp = startTimestamp;
        proposal.endTimestamp = endTimestamp;
        proposal.creator = msg.sender;
        proposal.resultsRevealed = false;

        _maxVotesPerParticipant[proposalId] = maxVotesPerUser == 0 ? 1 : maxVotesPerUser;

        delete _encryptedTallies[proposalId];
        euint32[] storage tallies = _encryptedTallies[proposalId];
        for (uint256 i = 0; i < choices.length; i++) {
            tallies.push(FHE.asEuint32(0));
            FHE.allowThis(tallies[i]);
        }

        delete _pendingRevealHandles[proposalId];
        delete _revealedResults[proposalId];

        emit ProposalInitiated(proposalId, msg.sender, title, startTimestamp, endTimestamp);
    }

    function submitEncryptedChoice(
        uint256 proposalId,
        uint256 choiceIndex,
        externalEuint32 encryptedVote,
        bytes calldata proof
    ) external proposalExists(proposalId) {
        Proposal storage proposal = _proposals[proposalId];
        require(block.timestamp >= proposal.startTimestamp && block.timestamp <= proposal.endTimestamp, "voting not active");
        require(choiceIndex < proposal.choices.length, "invalid choice index");

        uint32 currentVotes = _participantVoteCount[proposalId][msg.sender];
        require(currentVotes < _maxVotesPerParticipant[proposalId], "vote limit exceeded");
        _participantVoteCount[proposalId][msg.sender] = currentVotes + 1;

        euint32 voteValue = FHE.fromExternal(encryptedVote, proof);
        euint32[] storage tallies = _encryptedTallies[proposalId];
        tallies[choiceIndex] = FHE.add(tallies[choiceIndex], voteValue);
        FHE.allowThis(tallies[choiceIndex]);

        delete _pendingRevealHandles[proposalId];
        proposal.resultsRevealed = false;

        emit BallotSubmitted(proposalId, msg.sender, choiceIndex);
    }

    function submitEncryptedVector(
        uint256 proposalId,
        externalEuint32[] calldata vectorChoices,
        bytes calldata proof
    ) external proposalExists(proposalId) {
        Proposal storage proposal = _proposals[proposalId];
        require(block.timestamp >= proposal.startTimestamp && block.timestamp <= proposal.endTimestamp, "voting not active");

        euint32[] storage tallies = _encryptedTallies[proposalId];
        require(vectorChoices.length == tallies.length, "choice vector length mismatch");

        uint32 currentVotes = _participantVoteCount[proposalId][msg.sender];
        require(currentVotes < _maxVotesPerParticipant[proposalId], "vote limit exceeded");
        _participantVoteCount[proposalId][msg.sender] = currentVotes + 1;

        for (uint256 i = 0; i < vectorChoices.length; i++) {
            euint32 encryptedValue = FHE.fromExternal(vectorChoices[i], proof);
            tallies[i] = FHE.add(tallies[i], encryptedValue);
            FHE.allowThis(tallies[i]);
        }

        delete _pendingRevealHandles[proposalId];
        proposal.resultsRevealed = false;

        emit BallotSubmitted(proposalId, msg.sender, type(uint256).max);
    }

    function requestTallyReveal(uint256 proposalId)
        external
        proposalExists(proposalId)
        returns (bytes32[] memory handles)
    {
        Proposal storage proposal = _proposals[proposalId];
        require(block.timestamp > proposal.endTimestamp, "voting still active");
        require(!proposal.resultsRevealed, "results already published");

        euint32[] storage tallies = _encryptedTallies[proposalId];
        require(tallies.length > 0, "no tallies available");

        delete _pendingRevealHandles[proposalId];
        bytes32[] storage pendingHandles = _pendingRevealHandles[proposalId];

        handles = new bytes32[](tallies.length);
        for (uint256 i = 0; i < tallies.length; i++) {
            tallies[i] = FHE.makePubliclyDecryptable(tallies[i]);
            bytes32 handle = FHE.toBytes32(tallies[i]);
            pendingHandles.push(handle);
            handles[i] = handle;
        }

        emit TallyRevealRequested(proposalId, handles);
    }

    function resolveTallyCallback(
        uint256 proposalId,
        bytes calldata cleartexts,
        bytes calldata decryptionProof
    ) external proposalExists(proposalId) {
        Proposal storage proposal = _proposals[proposalId];
        require(block.timestamp > proposal.endTimestamp, "voting still active");
        require(!proposal.resultsRevealed, "results already resolved");

        bytes32[] storage handles = _pendingRevealHandles[proposalId];
        require(handles.length == proposal.choices.length, "handles mismatch");

        FHE.checkSignatures(handles, cleartexts, decryptionProof);

        uint32[] memory decodedTallies = abi.decode(cleartexts, (uint32[]));
        require(decodedTallies.length == proposal.choices.length, "decoded tally mismatch");

        RevealedResults storage stored = _revealedResults[proposalId];
        stored.proposalId = proposalId;
        stored.tallies = decodedTallies;
        stored.cleartexts = cleartexts;
        stored.decryptionProof = decryptionProof;
        stored.revealTime = uint64(block.timestamp);

        proposal.resultsRevealed = true;
        delete _pendingRevealHandles[proposalId];

        emit ResultsPublished(proposalId, decodedTallies, decryptionProof);
    }

    function getProposalDetails(uint256 proposalId)
        external
        view
        proposalExists(proposalId)
        returns (
            string memory title,
            string memory description,
            string[] memory choices,
            uint64 startTimestamp,
            uint64 endTimestamp,
            bool resultsRevealed,
            address creator
        )
    {
        Proposal storage proposal = _proposals[proposalId];
        return (
            proposal.title,
            proposal.description,
            proposal.choices,
            proposal.startTimestamp,
            proposal.endTimestamp,
            proposal.resultsRevealed,
            proposal.creator
        );
    }

    function getTotalProposals() external view returns (uint256) {
        return _proposalCounter;
    }

    function getProposalStatus(uint256 proposalId) external view proposalExists(proposalId) returns (uint8) {
        Proposal storage proposal = _proposals[proposalId];
        if (proposal.resultsRevealed) {
            return 3; // results published
        }
        if (block.timestamp < proposal.startTimestamp) {
            return 0; // pending
        }
        if (block.timestamp <= proposal.endTimestamp) {
            return 1; // active
        }
        return 2; // ended
    }

    function getEncryptedTallies(uint256 proposalId)
        external
        view
        proposalExists(proposalId)
        returns (euint32[] memory)
    {
        euint32[] storage tallies = _encryptedTallies[proposalId];
        euint32[] memory result = new euint32[](tallies.length);
        for (uint256 i = 0; i < tallies.length; i++) {
            result[i] = tallies[i];
        }
        return result;
    }

    function getPendingRevealHandles(uint256 proposalId)
        external
        view
        proposalExists(proposalId)
        returns (bytes32[] memory)
    {
        bytes32[] storage handles = _pendingRevealHandles[proposalId];
        bytes32[] memory result = new bytes32[](handles.length);
        for (uint256 i = 0; i < handles.length; i++) {
            result[i] = handles[i];
        }
        return result;
    }

    function getPublishedResults(uint256 proposalId)
        external
        view
        proposalExists(proposalId)
        returns (RevealedResults memory)
    {
        return _revealedResults[proposalId];
    }

    function getParticipantVoteCount(address participant, uint256 proposalId)
        external
        view
        proposalExists(proposalId)
        returns (uint32)
    {
        return _participantVoteCount[proposalId][participant];
    }

    function getMaxVotesPerParticipant(uint256 proposalId)
        external
        view
        proposalExists(proposalId)
        returns (uint32)
    {
        return _maxVotesPerParticipant[proposalId];
    }
}
