# VoiceOver AI - Video Narration Translator & Podcast Generator

## Overview

VoiceOver AI is an AI-powered media production platform with two main features:

1. **Video Narration Translation**: Upload videos in any language and convert spoken narration into another language using AI-generated voice-over. The app focuses on voice replacement (not lip synchronization), creating smooth, natural narration in the target language while preserving original visuals.

2. **AI Podcast Generator**: Create multi-speaker podcasts from topics (AI-generated scripts) or provided scripts, with 2-3 configurable speakers, dynamic Speechify voice selection (including custom cloned voices), and MP3 output.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS custom properties for theming (light/dark mode support)
- **Build Tool**: Vite with React plugin

The frontend follows a component-based architecture with:
- **Layout**: Sidebar-based dashboard layout using shadcn/ui SidebarProvider
- **Navigation**: AppSidebar component with links to Dashboard, Video Translation, Podcast Generator, and Settings
- Page components in `client/src/pages/`:
  - `dashboard.tsx` - Main welcome page with quick action cards
  - `video.tsx` - Video translation upload and configuration
  - `podcast.tsx` - Podcast generator with tabbed input modes
  - `settings.tsx` - Settings with 3 tabs (API Keys, Custom Voices, System Prompts)
  - `processing.tsx` - Video processing status page
- Reusable UI components in `client/src/components/`
- shadcn/ui primitives in `client/src/components/ui/`
- Custom hooks in `client/src/hooks/`

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript with ES modules
- **File Uploads**: Multer for handling multipart form data (videos up to 500MB)
- **Real-time Updates**: WebSocket server for processing progress updates
- **Video Processing**: FFmpeg via fluent-ffmpeg for audio extraction and video manipulation

The server follows a modular structure:
- `server/routes.ts` - API endpoints and WebSocket handling
- `server/videoProcessor.ts` - Video processing pipeline orchestration
- `server/storage.ts` - In-memory data storage for video projects
- `server/podcastStorage.ts` - In-memory data storage for podcast projects
- `server/podcastGenerator.ts` - Gemini-based script generation and parsing
- `server/podcastProcessor.ts` - TTS conversion and audio assembly
- Service modules for external integrations (gemini, openrouter, speechify)

### Data Storage
- **Primary Storage**: In-memory storage (`MemStorage` class) for video project metadata
- **Database Schema**: Drizzle ORM with PostgreSQL schema defined (ready for database integration)
- **File Storage**: Google Cloud Storage integration via Object Storage service
- **Temporary Files**: `/tmp/voiceover-ai/` for processing intermediates

### Video Processing Pipeline
The application processes videos through these stages:
1. **Uploading** - File upload handling
2. **Extracting Audio** - FFmpeg audio track extraction
3. **Transcribing** - Gemini AI speech-to-text
4. **Detecting Subtitles** - Gemini vision for burned-in subtitle detection
5. **Translating** - OpenRouter API (Qwen model) for text translation
6. **Generating Narration** - Speechify API for text-to-speech
7. **Replacing Audio** - FFmpeg audio replacement
8. **Exporting** - Final video assembly

### API Structure
RESTful API endpoints under `/api/`:

**Video Translation:**
- `POST /api/projects` - Create new video project with file upload
- `GET /api/projects/:id` - Get project status and details
- `GET /api/projects/:id/preview` - Stream video preview
- `GET /api/projects/:id/download` - Download processed video
- WebSocket `/ws/progress/:id` - Real-time processing progress updates

**Podcast Generation:**
- `POST /api/podcasts` - Create new podcast (topic or script input)
- `GET /api/podcasts/:id` - Get podcast status and details
- `GET /api/podcasts/:id/audio` - Stream podcast audio
- `GET /api/podcasts/:id/download` - Download podcast MP3
- WebSocket `/ws/podcast/:id` - Real-time processing progress updates

### Podcast Processing Pipeline
The podcast generator processes requests through these stages:
1. **Generating Script** - Gemini AI or Groq (Llama) creates structured dialogue from topic or parses provided script
2. **Converting Speech** - Speechify TTS generates audio for each scene with speaker-assigned voices
3. **Assembling Audio** - FFmpeg concatenates scene audio clips
4. **Exporting** - Final MP3 output

## External Dependencies

### AI Services
- **Google Gemini** (`@google/genai`) - Speech transcription and subtitle detection via vision analysis
- **OpenRouter API** - Language translation using Qwen 2.5 72B model
- **Speechify API** - Text-to-speech voice generation with multiple voice styles and languages

### Cloud Services
- **Google Cloud Storage** - Video and processed file storage via Replit's Object Storage integration
- **PostgreSQL** - Database (configured via `DATABASE_URL` environment variable)

### Required Environment Variables
- `DATABASE_URL` - PostgreSQL connection string
- `AI_INTEGRATIONS_GEMINI_API_KEY` - Gemini API key
- `AI_INTEGRATIONS_GEMINI_BASE_URL` - Gemini API base URL
- `OPENROUTER_API_KEY` - OpenRouter API key for translation (optional if configured via Settings)
- `SPEECHIFY_API_KEY` - Speechify API key for voice generation (optional if configured via Settings)
- `GROQ_API_KEY` - Groq API key for fast Llama-based script generation (optional if configured via Settings)
- `PUBLIC_OBJECT_SEARCH_PATHS` - Object storage bucket paths
- `CONFIG_SECRET` - Secret key for encrypting stored API keys

### Settings Management
The application includes a Settings page (/settings) with three tabs:

1. **API Keys Tab**: Configure all external service credentials
   - Script Generation: Gemini (default) or Groq (Llama 3.3 70B, Mixtral, etc.)
   - Translation Provider: OpenRouter or Alibaba Cloud DashScope (Qwen VL)
   - Voice Generation: Speechify API

2. **Custom Voices Tab**: View and manage Speechify custom/cloned voices

3. **System Prompts Tab**: Customize AI behavior for podcast script generation

API keys are encrypted server-side using AES-256-GCM before storage. The Settings page shows masked key previews and allows updating keys without exposing existing values.

### Key NPM Packages
- `fluent-ffmpeg` - FFmpeg wrapper for video/audio processing
- `drizzle-orm` / `drizzle-kit` - Database ORM and migrations
- `ws` - WebSocket server implementation
- `multer` - File upload handling
- `p-retry` / `p-limit` - Rate limiting and retry logic for API calls