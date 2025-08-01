# Running the Azure Pronunciation App

## Setup Instructions

1. Make sure you have Node.js installed on your system

2. Install dependencies:
```
npm install
```

3. Configure your Azure Speech Service credentials:

   You need to add your Azure Speech Service credentials to the `.env.local` file. The file has been created with placeholder values:
   
   ```
   NEXT_PUBLIC_AZURE_SPEECH_KEY=your_azure_speech_key_here
   NEXT_PUBLIC_AZURE_SPEECH_REGION=your_azure_region_here
   ```
   
   Replace the placeholders with your actual Azure Speech Service key and region.

## Getting Azure Speech Service Credentials

If you don't have Azure Speech Service credentials:

1. Sign in to the [Azure portal](https://portal.azure.com/)
2. Create a new Speech Service resource:
   - Click "Create a resource"
   - Search for "Speech" and select "Speech"
   - Fill in the required details and click "Create"
3. Once deployed, go to your Speech resource
4. Navigate to "Keys and Endpoint" in the left menu
5. Copy one of the keys (KEY1 or KEY2) and your region
6. Update the `.env.local` file with these values

## Running the App

After setting up your credentials, you can run the app:

```
npm run dev
```

The application will be available at [http://localhost:3000](http://localhost:3000)

## Troubleshooting

- If you see errors related to authentication or missing credentials, verify your Azure Speech Service key and region are correctly set in the `.env.local` file.
- Make sure your Azure subscription is active and has not exceeded its quota.
- Verify that you're using a supported browser for audio recording functionality.
