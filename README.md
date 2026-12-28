# MatchScope control center

This package replaces the earlier Vercel version of MatchScope. Upload the contents of this folder to the root of your GitHub repository.

## Publish the upgrade

1. Open your MatchScope GitHub repository.
2. Upload index.html, style.css, shared.js, dashboard.js, manage.html, manage.js, config.json and the api folder.
3. Keep api/data.mjs in the api folder. Remove the old server.ts if it is still present.
4. Commit the changes to the branch connected to Vercel. Wait for the deployment to show Ready.
5. Open your website and append /manage.html to its address.

## Change settings

1. Open /manage.html on your website.
2. Edit the name, announcement, visible leagues and home advantage. Browse a competition to select a featured match or pin and hide news stories.
3. Click Download config.json.
4. On GitHub, replace the root config.json with the downloaded file and commit the change.
5. Wait for Vercel to deploy, then refresh the website.

The control page prepares a local draft. Only the published config.json changes the public site. A featured match is used when it appears in the current competition's scoreboard. News choices apply while those stories remain in the feed. Predictions use league standings and the home advantage setting.

The sports feed is provided by ESPN and may change or become unavailable.
