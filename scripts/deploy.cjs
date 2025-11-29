const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log(`🚀 Network: ${hre.network.name}`);
  console.log(`👤 Deployer: ${deployer.address}`);

  const stellarVoteCore = await hre.ethers.deployContract("StellarVoteCore");
  await stellarVoteCore.waitForDeployment();

  console.log(`✅ StellarVoteCore deployed at: ${await stellarVoteCore.getAddress()}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
