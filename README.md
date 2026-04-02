# Exam Splitter AI - Local Setup Guide

This app allows you to split exam PDFs into individual questions using AI vision.

## Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- A Gemini API Key from [Google AI Studio](https://aistudio.google.com/)

## Setup Instructions

1. **Extract the ZIP file** you downloaded from AI Studio.
2. **Open a terminal** in the project folder.
3. **Install dependencies**:
   ```bash
   npm install
   ```
4. **Configure Environment Variables**:
   - Create a file named `.env` in the root directory.
   - Add your Gemini API key:
     ```env
     VITE_GEMINI_API_KEY=your_api_key_here
     ```
5. **Start the development server**:
   ```bash
   npm run dev
   ```
6. **Open your browser** to the URL shown in the terminal (usually `http://localhost:3000`).

## Running "Without Limits"
The Gemini API free tier has rate limits. To increase these:
1. Go to [Google AI Studio Billing](https://aistudio.google.com/app/billing).
2. Enable pay-as-you-go billing.
3. Your existing API key will now have significantly higher limits.

## Privacy
When running locally, your files are processed in your browser and sent directly to the Gemini API. No data is stored on any other third-party servers.
