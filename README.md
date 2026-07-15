<div align="center">
<img width="1200" height="400" alt="NagarSeva" src="https://img.shields.io/badge/NagarSeva-Civic%20Issue%20Platform-blue?style=for-the-badge" />
</div>

# NagarSeva: Hyperlocal Citizen Voice Platform

A full-stack **civic issue reporting and management platform** powered by AI (Gemini). Citizens report municipal problems (potholes, water leaks, garbage, streetlight failures, etc.), and the system uses computer vision and NLP to classify, prioritize, and route issues to the appropriate municipal departments.

**Live Demo:** https://nagar-seva-dusky.vercel.app

## Key Features

- **AI-Powered Issue Analysis**: Gemini Vision analyzes uploaded photos to confirm issue category and severity
- **Real-time Issue Tracking**: Live map view with SSE updates for all reported civic issues
- **Smart Duplicate Detection**: Identifies and prevents duplicate issue reports within the same location
- **Department Routing**: Automatically assigns issues to appropriate municipal departments with resolution timeframes
- **Community Verification**: Citizens can upvote, comment, and verify issue resolutions
- **AI Civic Assistant**: Chat with Gemini-powered assistant to query local ward data
- **Bilingual Support**: English and Hindi interface
- **Gamified Engagement**: Civic score system to encourage citizen participation

## Stack

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS
- **Backend**: Express.js + Node.js + Gemini AI API
- **Database**: Firebase Firestore (cloud-native) + Local JSON (fallback)
- **Real-time**: Server-Sent Events (SSE) for live updates
- **UI Components**: Lucide React icons, Recharts for data visualization, Motion for animations

## Project Structure

```
src/
  components/        React pages and UI components
    AuthPage.tsx     Authentication (email/Google OAuth)
    DigitalTwinPage.tsx    GIS map and 3D visualization
    IssueDetailPage.tsx    Individual issue view with AI analysis
    AICivicAssistantPage.tsx  Chat with Gemini assistant
    CommunityFeedPage.tsx  Issue feed and voting
    
  App.tsx           Main router and state management
  firebase.ts       Firestore initialization and error handling
  types.ts          TypeScript interface definitions
  translations.ts   i18n strings (EN/HI)
  utils/
    imageCompressor.ts  Client-side image optimization
    
  index.css         Tailwind + custom styles

server.ts          Express backend with all API endpoints
package.json       Dependencies and build scripts
vite.config.ts     Vite configuration
tsconfig.json      TypeScript settings
```

## Setup & Installation

### Prerequisites
- Node.js 18+
- Google Gemini API Key ([Get one here](https://aistudio.google.com/app/apikey))
- Firebase project with Firestore enabled

### 1. Clone and Install
```bash
git clone https://github.com/Varun-Khandelwal31/NagarSeva.git
cd NagarSeva
npm install
```

### 2. Configure Environment
Create `.env.local` in the root directory:
```env
GEMINI_API_KEY=your_api_key_here
```

### 3. Firebase Setup
Update `firebase-applet-config.json` with your Firebase credentials:
```json
{
  "projectId": "your-project-id",
  "appId": "your-app-id",
  "apiKey": "your-api-key",
  "authDomain": "your-auth-domain",
  "firestoreDatabaseId": "your-database-id",
  "storageBucket": "your-storage-bucket",
  "messagingSenderId": "your-sender-id"
}
```

### 4. Run Locally
```bash
npm run dev
```
Backend runs on `http://localhost:3000`

### 5. Build for Production
```bash
npm run build
npm run start
```

## API Endpoints

### Issues Management
- `GET /api/issues` - Fetch all issues
- `GET /api/issues/:id` - Get specific issue details
- `POST /api/issues` - Create a new civic issue
- `POST /api/issues/:id/vote` - Upvote an issue
- `POST /api/issues/:id/status` - Update issue status (Open → In Progress → Resolved)

### AI Analysis Endpoints
- `POST /api/gemini/analyze-image` - AI photo verification
- `POST /api/gemini/analyze-issue` - Full issue analysis + duplicate detection
- `POST /api/gemini/verify-resolution` - Before/after photo comparison for resolution validation
- `POST /api/gemini/daily-summary` - Executive summary of municipal activity
- `POST /api/gemini/civic-assistant` - Chat with AI assistant
- `POST /api/gemini/universal-search` - Smart search filtering

### Real-time
- `GET /api/issues/stream` - Server-Sent Events (SSE) for live updates

## How It Works

### Issue Reporting Flow
1. **User Reports Issue**
   - Select category (Pothole, Streetlight, Water, etc.)
   - Provide location and description
   - Upload photo

2. **AI Image Analysis**
   - Gemini Vision confirms issue type and severity
   - Returns confidence score and analysis

3. **Smart Analysis**
   - Gemini analyzes nearby issues to detect duplicates
   - Assigns priority score (0-100) based on safety impact
   - Routes to appropriate municipal department
   - Estimates resolution timeframe

4. **Community Engagement**
   - Citizens upvote issues to increase visibility
   - Track status changes (Open → In Progress → Resolved)
   - Verify resolutions with after photos

5. **AI Assistant**
   - Citizens chat with Gemini-powered bot
   - Query local ward statistics and issue statuses
   - Get personalized civic information

## Error Handling & Fallbacks

- **Gemini API Unavailable**: System falls back to local AI analyzer with hardcoded heuristics
- **Firebase Offline**: Falls back to local JSON file storage
- **Image Compression**: Client-side compression to prevent Firestore document size limits

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see LICENSE file for details

## Support & Contact

- **Issues**: Report bugs on [GitHub Issues](https://github.com/Varun-Khandelwal31/NagarSeva/issues)
- **Discussions**: Join community discussions
- **Website**: https://nagar-seva-dusky.vercel.app

---

**NagarSeva** - Empowering citizens to build better cities, one report at a time. 🏙️
