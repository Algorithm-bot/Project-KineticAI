# SahiForm Project Viva Questions and Answers

## 1. What does this application do?

SahiForm is a real-time AI fitness coaching platform that helps users perform exercises with better form. It uses a camera and MediaPipe pose detection to identify body landmarks, calculate joint angles, count repetitions, score form, and provide coaching feedback. The app also includes workout planning, nutrition tracking, session history, voice cues, and downloadable PDF reports. Most of the exercise analysis happens directly inside the browser.

## 2. What problem does the project solve?

The project solves the problem of users not knowing whether they are performing an exercise correctly when a trainer or gym coach is unavailable. It gives automated visual, text, and voice feedback without requiring additional wearable sensors or specialist equipment. It can also warn about shallow movement, left-right asymmetry, rushing, and fatigue across repetitions. The main goal is to make basic form coaching more accessible and private.

## 4. Who is the target user?

The target users are fitness enthusiasts, beginners, people following a home workout routine, and users doing physiotherapy or mobility exercises. It can benefit people who want immediate feedback but do not have a personal trainer nearby. It is not intended to replace a physiotherapist or medical diagnosis. The interface includes a disclaimer that the application is a fitness coaching tool rather than a medical device.

## 5. What is the complete technology stack?

The frontend is built with React 19, TypeScript, and Vite 8. Styling uses Tailwind CSS, shadcn-style UI components, Radix-based primitives, and Framer Motion. Pose tracking uses Google MediaPipe Tasks Vision with WebAssembly and the WebGL GPU delegate. Firebase is used for authentication and user profile storage, Zustand manages application state, Groq powers AI coaching and nutrition analysis, and pdfmake generates reports.

## 6. Why was React used?

React was used because the application has many interactive and reusable interfaces such as camera panels, dashboards, dialogs, navigation, and form controls. Its component model makes it easier to divide the UI into independent pieces. React hooks are also useful for managing camera loops, timers, pose detection, and subscriptions. React Router provides navigation between dashboard, session, review, nutrition, plan, and settings pages.

## 7. Why was TypeScript used?

TypeScript provides static types for exercises, landmarks, joint angles, sessions, users, and coaching cues. This reduces mistakes when angles or state data move between hooks, stores, and analysis functions. It also improves code completion and makes the project easier to maintain. The build script runs TypeScript compilation before the Vite production build.

## 8. Why was Vite used?

Vite was used as the build and development tool because it provides a fast development server and efficient modern bundling. It supports the React TypeScript setup and environment variables with a simple configuration. Vite also works well with the progressive web app plugin. This makes the app suitable for a browser-based deployment on Vercel.

## 9. What state management library is used?

The project uses Zustand for application state. Separate stores manage authentication, session metrics, history, workout plans, nutrition, dashboard data, and settings. Zustand is small, straightforward, and avoids unnecessary boilerplate for a client-heavy application. Stores such as session history and nutrition data can also use persistence so information remains available after refreshing.

## 10. Why was Zustand chosen instead of Redux?

Zustand was chosen because the project does not need a complex Redux-style action and reducer structure for every feature. It allows components to read state and call actions directly with a small API. It is still capable of subscriptions and persistence through middleware. This keeps the code easier to read and faster to develop.

## 11. What is the overall high-level architecture?

The architecture begins with the browser camera stream provided through the getUserMedia API. MediaPipe processes each video frame and returns thirty-three pose landmarks, after which the application calculates joint angles. A session controller sends those angles into the rep counter, form scorer, fatigue detector, and coaching modules. The resulting metrics update the Zustand stores and are displayed on the camera canvas and dashboard, with optional external AI and PDF services.

## 12. Can you explain the architecture as a diagram?

The flow is Camera Feed to MediaPipe PoseLandmarker, then to the Joint Angle Engine. The joint angles go to the Rep Counter, Form Scorer, Symmetry Analysis, and Fatigue Detector. These outputs go to the Session Store and the user interface, where they update overlays and metrics. The coaching layer can use rule-based cues, Groq or Gemini AI, and Web Speech, while Firebase handles identity and profile data.

## 13. Is this application fully backend-free?

No, it is browser-heavy but not completely backend-free. Exercise pose tracking and repetition analysis run entirely in the browser, and the camera video is not uploaded for those calculations. However, Firebase Authentication and Firestore provide account and profile services, while serverless API functions handle Groq nutrition requests securely. External AI APIs may also be contacted for coaching. Therefore, it is better described as privacy-first and client-native rather than entirely backend-free.

## 14. What does MediaPipe do in this project?

MediaPipe Tasks Vision estimates a human pose from every camera frame. It identifies thirty-three body landmarks such as shoulders, elbows, hips, knees, and ankles. The application then combines selected landmarks into three-point joint pairs and calculates the angle at the middle point. For example, a knee angle can be calculated from the hip, knee, and ankle positions.

## 15. Why was MediaPipe used instead of sending video to a server?

MediaPipe was used because it can run directly in the browser through WebAssembly and a GPU delegate. This gives privacy because the video and landmarks are processed locally. It also reduces network delay and server cost because no video stream needs to be uploaded continuously. The trade-off is that model loading depends on the device, browser support, and available GPU resources.

## 16. What are the pose model variants?

The settings provide lite, full, and heavy MediaPipe pose model preferences. The lite model is lighter and may run faster on less powerful devices. The full model offers a compromise between speed and accuracy, while the heavy model is intended for better accuracy when device performance is sufficient. The application recreates the MediaPipe PoseLandmarker when the selected model changes.

## 17. How does the camera flow work?

The useCamera hook requests camera access through the browser getUserMedia API with a preferred 1280 by 720 resolution and about thirty frames per second. It attaches the resulting MediaStream to a hidden video element and exposes status values such as idle, requesting, active, denied, and error. The pose hook reads frames from that video and renders a skeleton on a canvas. Users can switch cameras or stop the camera through the session controls.

## 18. How does pose detection run efficiently?

The application uses requestAnimationFrame to process video frames and stores landmarks and joint angles in React refs instead of ordinary state. This avoids triggering React renders for every frame. MediaPipe detection runs with monotonically increasing timestamps, and a canvas is updated directly for the skeleton overlay. The analysis hook polls the angle refs at 10 Hz, which is enough for rep counting and form feedback without overloading React.

## 19. How are joint angles calculated?

The Joint Angle Engine receives three landmarks, consisting of a proximal point, a vertex point, and a distal point. It uses the 3D positions and a vector angle calculation to find the angle at the vertex. It also checks landmark confidence before including an angle. The result is stored with a joint name, angle value, confidence, and left or right side.

## 20. How does rep counting work?

Rep counting is implemented as a finite state machine with standing, descending, bottom, and ascending phases. The counter compares the current primary joint angle with the standing and bottom ranges for the selected exercise. For decreasing-angle exercises, such as a squat or curl, the angle generally falls and then rises, while increasing-angle exercises use the opposite interpretation. A repetition is recorded only after the full sequence completes within a minimum-duration rule.

## 21. Why was a state machine used for rep counting?

A state machine prevents random angle noise or partial movements from being counted as complete repetitions. It provides a clear progression and makes the logic easier to test than a single threshold check. It can also distinguish between descending, hold, and ascending phases. The same state machine supports both angle-increasing and angle-decreasing exercises.

## 22. How are partial and fast repetitions handled?

If the user leaves the starting position but does not reach the configured bottom range, the counter resets instead of recording a repetition. If a repetition returns to standing faster than the exercise-specific minimum duration, it is also rejected or not counted. This helps reduce false counts caused by bouncing or incomplete movement. The squat configuration, for example, uses a 1500 millisecond minimum rep duration.

## 23. How is form scoring calculated?

Each completed repetition receives a weighted score out of 100. Depth contributes 30 percent, alignment 25 percent, symmetry 20 percent, control 15 percent, and range of motion 10 percent. Depth compares the deepest primary angle with an exercise-specific golden range. Alignment compares secondary joints and spine-related values, while symmetry compares left and right joint angles.

## 24. What is depth scoring?

Depth scoring checks whether the deepest joint angle reached the configured target range. A value inside the golden range receives 100 points, while overshooting or undershooting receives a penalty. Overshoot uses a reduced score rather than simply rejecting the rep. The exact formula is also designed to be configurable for each exercise.

## 25. What is alignment scoring?

Alignment scoring checks secondary joints against their target ranges, such as knee or hip angles and spine deviation. It uses the bottom or hold phase because that is usually the point where form matters most. If a joint remains close to the middle of its target range, it receives a higher score. Joints that are missing or below the confidence threshold are skipped instead of being treated as perfect or failed.

## 26. How is symmetry calculated?

The application pairs left and right joint angles by removing the side label from the joint name. It calculates the average difference between the matching sides. A zero-degree difference produces 100, and deviations of 30 degrees or more produce 0. This gives a practical estimate of left-right compensation.

## 27. How is movement control scored?

Control is based on the duration of the descending or eccentric phase. An eccentric duration of two seconds or more receives 100, while shorter durations receive progressively lower scores. This rewards a controlled lowering phase and penalizes rushing. It is not a muscle-by-muscle analysis, but it is a useful high-level speed indicator.

## 28. How does fatigue detection work?

Fatigue detection examines the completed repetition log instead of only the latest frame. It looks for depth fading, left-right asymmetry, speed collapse, and a declining rolling form-score trend. A warning is generated after three repeating depth declines or persistent asymmetry. A critical form-trend warning appears when the recent average form score falls below 70.

## 29. What is the wrong-exercise detection feature?

The system tracks recent movement in shoulder, elbow, wrist, hip, knee, ankle, and spine groups. It compares whether the expected lower-body or upper-body joints are moving in the selected exercise. If the movement clearly does not match the selected exercise, the app waits for consistent mismatch frames before showing a warning. Repetition counting is paused while the mismatch remains active.

## 30. How are exercise configurations structured?

Each exercise has its own configuration object containing an ID, name, category, description, primary joint, secondary joints, golden ranges, target repetitions and sets, rest time, and standing and bottom angles. These objects are registered in an exercise index. Using configuration instead of hardcoding each exercise keeps the rep counter and form scorer reusable.

## 31. How many exercises are included?

The application includes ten exercises. They are a squat, push-up, Romanian deadlift, overhead press, bicep curl, shoulder external rotation, knee extension, glute bridge, Warrior II, and tree pose. They cover lower-body strength, upper-body strength, physiotherapy rehabilitation, and yoga or mobility categories. The project can be extended by adding a configuration file and registering it in the exercise index.

## 32. What AI services are used for coaching?

The live coaching hook can call the Groq chat completions API with the openai/gpt-oss-120b model. It sends concise exercise details and high-confidence joint angles and requests a single cue under fifteen words. The project also contains Gemini coaching functions for post-set and session summary feedback using Gemini 2.0 Flash. The relevant API key must be configured in environment variables.

## 33. How do rule-based coaching cues work?

Rule-based cues are generated locally from joint-angle conditions and do not require an API. This allows immediate feedback even when internet access or an API key is unavailable. The cue engine compares the current posture with exercise golden ranges and symmetry values. This is useful as a fast fallback while optional generative AI provides longer or more personalized coaching.

## 34. How does voice coaching work?

Voice coaching uses the browser Web Speech API. When a coaching cue is added to the session store and voice coaching is enabled, the hook creates a SpeechSynthesisUtterance. It cancels previous speech, controls the speaking rate and volume, and speaks the cue aloud. It also avoids repeating the same cue too frequently.

## 35. How does authentication work?

Authentication uses Firebase Authentication with email and password, Google popup sign-in, and password reset support. Firebase returns an authenticated user, after which the app loads or creates a Firestore user profile. The authentication store listens for state changes and exposes loading, authenticated, and error states. Route guards prevent unauthenticated users from opening protected pages.

## 36. What is onboarding used for?

Onboarding collects the user fitness profile and marks the profile as complete. It allows the application to personalize workout plans and nutrition targets. Pages that depend on the profile, such as Nutrition and Plan, display a prompt to complete onboarding if data is missing. The profile is stored with the user document in Firestore.

## 37. How does the workout planner work?

The workout planner reads the user's fitness profile and generates a progressive weekly plan. The user can choose the number of weeks and navigate through generated weeks. Each training day contains exercises, sets, repetitions, rest periods, RPE, and notes. The interface allows editing, adding or removing exercises, marking rest days, saving changes, regenerating the plan, and exporting the plan as text.

## 38. How does nutrition tracking work?

The nutrition page allows users to log meals for breakfast, lunch, dinner, or snacks. It calculates calories and macronutrients for the selected date and compares the totals with targets derived from the fitness profile. It also tracks water intake, frequent foods, weekly nutrition history, and manually entered quantities. Nutrition records are stored in a persistent Zustand store.

## 39. What API is used for food analysis?

The frontend sends a text description to the local or deployed `/api/analyze-food` endpoint. The serverless handler validates the request and calls the Groq chat completions API with the openai/gpt-oss-120b model. Groq returns a JSON object or array containing calories and macronutrients. The frontend validates the response and adjusts values according to the requested quantity or serving size.

## 40. Why is an API endpoint used for nutrition instead of calling Groq directly?

The endpoint keeps the Groq API key outside the browser bundle. It also gives the backend a place to validate requests and control response structure. The frontend can request either a single food or a complete meal and receive normalized nutrition data. This separation makes it harder to expose the API key and easier to update the prompt or model later.

## 41. How does session history work?

Each completed session can be saved as a record containing the exercise, date, repetitions, average score, best and worst score, duration, calories, and fatigue information. The history store persists up to one hundred records in localStorage using Zustand persistence. The review page filters sessions by week or month and calculates aggregate statistics. The export feature can generate a PDF session report.

## 42. How does the PDF report feature work?

The PDF generator dynamically imports pdfmake and its fonts only when report export is requested. It creates an A4 document containing the exercise name, date, session totals, form score, duration, calories, fatigue status, and rep-by-rep metrics. The report is generated in the browser and downloaded directly to the user's device. This avoids uploading session data to a reporting server.

## 43. Why was pdfmake used instead of a browser print function?

Pdfmake provides a structured, reusable document definition rather than depending on browser print CSS. It gives predictable tables and sections for a downloaded report. Dynamic importing reduces the initial JavaScript bundle size because PDF support is not required until export is clicked. This is more reliable for a dedicated downloadable report feature.

## 44. How is the application made installable?

The Vite PWA plugin adds a web app manifest and service worker configuration. The manifest defines the application name, icons, theme colors, portrait mode, and start URL. The service worker precaches application assets and caches MediaPipe CDN models and JavaScript bundles for offline or repeated use. This allows supported browsers to install SahiForm like an app.

## 45. Does the app work offline?

The pose detection and local rep analysis can continue after the required application assets and MediaPipe model are available. Rule-based coaching and PDF generation can also operate locally. Firebase authentication, external AI coaching, and Groq nutrition analysis require network access. The PWA cache improves loading reliability but does not make every external API available offline.

## 46. What privacy features does the app provide?

The live camera feed is processed locally for pose detection and repetition analysis. Landmark and angle data are not sent to MediaPipe servers after the model is loaded. No camera recording is uploaded in the core exercise feature. External AI requests send only selected summaries or text prompts, and users can disable AI or voice coaching in settings.

## 47. How is the confidence of pose landmarks handled?

The application filters joint calculations to ensure that all three landmarks used for an angle have sufficient confidence. It calculates a combined confidence value for the joint and ignores low-confidence angles. The live AI cue formatter only uses angles above 50 percent confidence. This reduces misleading calculations caused by occlusion or poor camera visibility.

## 48. Why are confidence checks important?

People may move partially outside the camera frame or place hands or joints in front of the body. In such situations MediaPipe may produce low-confidence or inaccurate landmarks. Confidence checks prevent weak data from affecting the rep counter and form score. They improve reliability but do not eliminate every error caused by bad lighting or camera positioning.

## 49. What testing approach is used?

The project uses Vitest for unit testing the analysis logic. Tests cover joint angle and mathematical behavior, rep state transitions, increasing and decreasing exercises, form score components, and fatigue detection. The test script runs the unit suite once, while watch mode supports continuous testing. The project build also runs TypeScript compilation and Vite bundling.

## 50. What edge cases are covered in rep counting tests?

The tests verify starting in the standing state, completing a full repetition, rejecting fast repetitions, rejecting partial repetitions, counting multiple reps, and supporting increasing-angle exercises. They also simulate the state transitions for overhead press and knee extension. These tests confirm that the state machine changes phases and increments counts correctly.

## 51. What edge cases are covered in form scoring tests?

The form scorer tests verify perfect depth, severe deviation, left-right asymmetry, slow versus fast eccentric movement, and full versus incomplete range of motion. They check that a perfect rep receives a high score and that poor posture and rushed movement lower the score. These tests validate the expected penalties rather than relying only on visual testing.

## 52. How does the app handle camera permission errors?

The camera hook catches getUserMedia failures and separates permission denial from general device errors. It shows a clear message asking the user to allow camera access in browser settings if permission was denied. It also handles cases where the stream cannot start or a selected camera cannot be found. Camera controls allow the user to retry or stop the stream.

## 53. How does route protection work?

The app uses guard components around protected and public routes. Authentication guard components show loading states before deciding whether to redirect. Public guard components keep signed-in users from opening the auth page, and onboarding guard logic directs users who have not completed their profile. Protected routes also show a sidebar or bottom navigation based on screen size.

## 54. How is the responsive layout implemented?

The app uses Tailwind CSS utility classes and responsive breakpoints. Desktop layouts use a fixed side navigation and a wide session area, while mobile layouts switch to bottom navigation. The session camera is approximately 70 percent wide on large screens and full width on mobile, with a collapsible metrics panel. Framer Motion adds route and panel transitions.

## 55. What is Framer Motion used for?

Framer Motion is used for animated page transitions and interface elements. The application wraps routed pages in AnimatePresence and adds motion to panels and overlays. It makes status changes and page navigation feel smoother. It does not participate in business or pose-analysis logic.

## 56. What trade-offs were made in the implementation?

The project prioritizes fast browser-side analysis and privacy, but this means pose accuracy depends on the user's camera, lighting, clothing, and device performance. State stored in localStorage is convenient but is not synchronized across devices. External AI introduces network latency and API limits. The scoring model is rule-based and high-level rather than a full clinical movement assessment.

## 57. Why not use a traditional backend server?

A traditional server was not needed for every feature because MediaPipe and analysis run in the browser. A browser-first design avoids server video streaming and keeps most data private. Firebase is still used for account and profile features, and serverless functions handle API-key-sensitive operations. This balances deployment simplicity, cost, and privacy.

## 58. Why not train a custom machine learning model?

A custom model would require a large labeled motion dataset, data collection consent, GPU training resources, and careful validation across body types and exercise styles. MediaPipe already provides reliable 33-landmark pose estimation. The project uses geometric joint analysis on top of that detection, which is more transparent and easier to configure. This approach is suitable for a practical prototype, but it is not a replacement for a clinically validated model.

## 59. Why not use wearable sensors or IMUs?

Wearable sensors could provide more precise joint motion data, but they require extra hardware and pairing. The goal of this project is a no-install, browser-only experience using an existing camera. That makes the application more accessible for demonstrations and home use. Wearables may improve accuracy but add cost and setup complexity.

## 60. What security measures are used?

API keys for Groq and Gemini are read from environment variables rather than being placed in the repository. The Groq nutrition key is only used in a server-side API handler. Firebase handles authentication and user profile access, while route guards prevent unauthorized UI access. Camera permissions are controlled by the browser, and the app has no direct video upload feature.

## 61. What are the limitations of the system?

The app may struggle with low light, background clutter, tight clothing, camera occlusion, and unusual camera angles. It cannot understand every exercise exactly and is not a medical assessment system. The wrong-exercise detector is deliberately conservative and skips ambiguous yoga or rehabilitation categories. Live AI cues may also depend on network speed and API availability.

## 62. How can the app be extended in the future?

Future improvements could include cloud session synchronization, a larger exercise library, exercise-specific model calibration, real-time pose smoothing, and more accurate fatigue models. The system could add multi-camera support and exportable CSV or clinical-style reports. It could integrate authenticated database rules and more careful user privacy controls. A custom dataset could also be used to improve movement classification.

## 63. How would you improve accuracy?

I would use more camera calibration, consistent full-body framing, and temporal smoothing over several frames. I would also improve confidence thresholds and calibrate angle ranges for each user's height and mobility. A larger tested dataset would help tune thresholds and validate the scoring formula. Recording additional metadata such as camera distance could also support better recommendations.

## 64. How would you improve personalization?

Personalization could use user height, reach, mobility, injury history, experience level, and performance trends. The app could adapt golden ranges rather than assuming one standard range for everyone. Plans and coaching could also adjust based on repeated fatigue and form performance. Any health-related inputs should be transparently explained and medically validated.

## 65. What happens when the pose model fails to load?

The pose hook captures the error and stores a human-readable model-load error. The interface can show that loading or initialization failed rather than silently treating it as a normal session. The previous detector is closed when the model variant changes. This prevents stale detection logic from continuing with a broken model.

## 66. What happens when no person is visible?

If MediaPipe returns no landmarks, the application clears the current landmarks and joint angles. The canvas renderer displays a “no pose” state instead of keeping stale skeleton lines on the screen. The exercise analysis loop also skips processing until valid angles are available. This prevents old measurements from creating false repetitions or scores.

## 67. How is the FPS value calculated?

The pose hook counts animation frames and measures elapsed time. Every second it calculates the current frame count and maintains the last ten FPS measurements as a history. It stores both current FPS and an averaged FPS in the session store. The FPS overlay displays this to help users understand whether the current device is processing smoothly.

## 68. How is elapsed session time calculated?

The session store records a start timestamp when the session becomes active. A timer in the session page reads the current time and updates an elapsed seconds value every second. Ending or resetting the session stops the active timer behavior and clears or preserves session data depending on the action. This value is used in dashboards and reports.

## 69. How are calories calculated?

The project contains an analysis-level calorie calculator that uses session duration or repetition and exercise-related estimates. The review summary can show calories from a saved session or a fallback estimate based on duration and repetitions. It should be described as an estimate rather than a precise measurement. The exact value depends on user weight and exercise intensity, which may require further personalization.

## 70. What is the role of localStorage?

Zustand persisted stores use localStorage to retain features such as settings, history, plans, and nutrition entries across page reloads. This makes the app useful without requiring a database for every local preference. LocalStorage is browser-specific and may be cleared by the user or private browsing settings. Sensitive authentication state is handled by Firebase rather than only by these stores.

## 71. What build and deployment setup is used?

The package scripts run Vite development, TypeScript and Vite builds, ESLint, and Vitest tests. The Vercel configuration supports frontend deployment of this Vite application. Vite PWA output is included in the build, and CDN model assets are configured to be cached. A CI workflow can run compilation, lint, tests, and build for pull requests or pushes.

## 72. How can I demonstrate the project in a viva?

I would begin by explaining the problem and showing the dashboard, onboarding, and exercise library. Then I would open a camera session and demonstrate pose landmarks, angle labels, rep counting, form score, and voice or AI cues. I would perform a poor repetition or wrong exercise briefly to show mismatch and fatigue behavior. Finally, I would show the review page and PDF export while explaining the architecture.

## 73. What is the most important part of the implementation?

The most important part is the integration of MediaPipe pose detection with the geometric analysis pipeline. This integration turns raw landmarks into meaningful joint angles, rep states, form scores, and coaching cues. The UI and external APIs are important extensions, but the local movement analysis is the core feature. The state machine and confidence filtering make that analysis more reliable.

## 74. What challenge did you face in building it?

A major challenge is preventing false rep counts and keeping the pose data stable across frames. Small camera movement can change landmark positions and create noisy angles. We handled this with state machines, minimum durations, landmark confidence checks, and repeated mismatch frames. Another challenge is balancing a larger client bundle and model loading time with real-time browser performance.

## 75. What would you say is not fully production-ready?

The movement scoring is a prototype rule engine and should not be treated as a clinical diagnosis. Long-term cloud synchronization and comprehensive backend authorization rules would need stronger production validation. API usage limits, offline handling, accessibility testing, and cross-device pose calibration also need further work. These areas can be improved before large-scale medical or commercial use.
