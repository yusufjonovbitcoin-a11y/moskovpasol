# Secure Identity Verification System

## 1. Project Description
A premium dark-themed multi-step authentication and identity verification web application. Users go through a 4-step flow: Login → CAPTCHA → Identity Form → OTP Verification. Includes a hidden log system for tracking successful registrations with localStorage persistence.

## 2. Page Structure
- `/` - Login Page (email/password authentication)
- `/captcha` - CAPTCHA Verification Page
- `/identity` - Passport/Identity Form Page (expandable sections)
- `/otp` - OTP Verification Page (6-digit code)

## 3. Core Features
- [x] Premium dark glassmorphism UI design
- [x] Multi-step authentication flow with progress bar
- [x] Email/password validation with real-time feedback
- [x] Canvas-based CAPTCHA with noise and refresh
- [x] Expandable identity form sections (Personal Info, Documents, Profile)
- [x] Webcam integration for live photo capture
- [x] Drag-and-drop passport photo upload
- [x] Household member selector (1–10 inline picker)
- [x] OTP auto-advance and auto-submit
- [x] Success animation with confetti effect
- [x] LocalStorage log system with registration history
- [x] Slide-in logs panel with CSV export
- [x] Mobile responsive (320px–1440px)
- [x] Micro-animations (hover scale, ripple, shake)
- [x] Smooth page transitions (slide/fade)

## 4. Data Model Design
### localStorage Schema
| Key | Type | Description |
|-----|------|-------------|
| `auth_logs` | Array | Registration log entries |

### Log Entry Structure
| Field | Type | Description |
|-------|------|-------------|
| id | string | Unique identifier |
| timestamp | string | ISO datetime |
| email | string | User email |
| username | string | Chosen username |
| fullName | string | Full name |
| nationality | string | Nationality |
| passportNumber | string | Passport number |
| householdCount | number | Household members |
| profilePhoto | string | Base64 image data |
| otpVerified | boolean | OTP status |

## 5. Backend / Third-party Integration Plan
- Supabase: Not needed for this version (localStorage-based)
- Shopify: Not needed
- Stripe: Not needed

## 6. Development Phase Plan

### Phase 1: Project Setup & Login Page
- Goal: Create routing, global styles, and the Login page
- Deliverable: Dark-themed login with validation and animations

### Phase 2: CAPTCHA & Identity Pages
- Goal: Build CAPTCHA verification and identity form
- Deliverable: Canvas CAPTCHA + expandable identity form with webcam

### Phase 3: OTP & Log System
- Goal: Build OTP verification and complete log system
- Deliverable: Auto-advance OTP + success animation + logs panel + CSV export

### Phase 4: Polish & Integration
- Goal: Connect all pages, add transitions, responsive testing
- Deliverable: Fully functional 4-page flow with smooth transitions