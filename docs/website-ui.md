# Website experience update

- The homepage hero and featured carousel stay in their original proportions.
- The homepage bento and game selection screens use the existing routes and game engines.
- Search is available in the navigation and through Ctrl/Cmd+K. It searches the published article catalogue and a fixed list of public website destinations. History searches open the existing history archive.
- Dark, light and AMOLED modes use the existing theme toggle. Favourite team and avatar choices are available in My Profile; favourite article category is on the homepage.
- Preferences, recently opened public game routes and article reading progress are stored in this browser only. They are not account data, not cross-device synchronized and not shared with the server. Disable local activity tracking or clear it in My Profile. No private room codes, scores or account details are stored by these features.
- Recommendations filter the already fetched latest/trending public articles; no extra homepage database query.
- Mobile website quick navigation is hidden on immersive game and workspace pages and in the Hub WebView.
- Motion honors reduced-motion preferences. Tournament progress, auction statuses and admin metrics derive from existing data; authorization and game rules are unchanged.
- No database migrations, package dependencies, new secrets or mobile app changes are required.

Review locally at desktop and mobile widths with the existing .env.local, then verify signed-in and guest navigation, article search, profile settings, games, auction controls, tournament score permissions and admin routes before deployment.
