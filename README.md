# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/46882bb2-9dbb-4565-ac98-400ed0c5fd5a

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/46882bb2-9dbb-4565-ac98-400ed0c5fd5a) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/46882bb2-9dbb-4565-ac98-400ed0c5fd5a) and click on Share -> Publish.

## How can I deploy the StellarVote smart contract?

1. Duplicate `.env.example` to `.env`, fill `SEPOLIA_RPC_URL`, `PRIVATE_KEY`, and optional `ETHERSCAN_API_KEY`. Hardhat supports Node 18/20/22, so make sure to use an LTS release locally.
2. Compile the contract to confirm the environment is ready:
   ```bash
   npm run contract:compile
   ```
3. Deploy to Sepolia with your funded account. The script prints the deployed address:
   ```bash
   npm run contract:deploy:sepolia
   ```
4. Update the frontend to talk to the new instance by setting `VITE_STELLAR_VOTE_CORE_ADDRESS` (and other Vite env values if needed) before running `npm run build`.
5. Optional: verify the contract on Etherscan once deployed:
   ```bash
   npx hardhat verify --network sepolia <deployed_address>
   ```

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
