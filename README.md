# Internship Mailer

A shareable Next.js app for sending separate internship applications to multiple recruiters.

## Run locally

Use Node.js 20.9 or newer. Copy `.env.example` to `.env.local` and complete the Google setup below. Run `pnpm install` and `pnpm dev`, then open [localhost:3000](http://localhost:3000).

## Set up Google OAuth

1. Create a [Google Cloud project](https://console.cloud.google.com/) and enable the **Gmail API**.
2. In **Google Auth Platform**, configure Branding, set Audience to **External**, and add your Gmail address and your friend's under **Test users** while the app is in Testing. Under Data Access, add the OpenID email identity scopes and `https://www.googleapis.com/auth/gmail.send`. [Google setup guide](https://support.google.com/cloud/answer/13461325)
3. In **Clients**, create a **Web application** OAuth client. Add `http://localhost:3000/api/gmail/callback` under **Authorized redirect URIs**.
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to the values from that client. Set `GOOGLE_REDIRECT_URI` to the exact registered callback URL. Keep the client secret server-side.

## Send an application

1. Select **Connect Gmail** under **Sender settings**, choose your Google account, and grant permission to send email.
2. Edit the optional CC address, subject, and message directly on the site. Replies go to your connected Gmail account.
3. Optionally choose a PDF or DOCX résumé up to 3 MB. The app attaches the file to every email in the batch. Select it again after reloading the page.
4. Enter a recipient address and click **Add another email** for each additional recipient, then click **Send email**. Keep the page open while the app sends. Each unique address gets a separate message using the same CC setting. If a send fails, the app stops and keeps the remaining addresses in the form.

The CC address, subject, and message are saved in your browser. The Gmail connection uses an encrypted persistent cookie and remains connected when the browser is closed. Gmail access tokens are renewed automatically while the connection is used. **Disconnect Gmail** is the manual logout and clears the local connection. To revoke the app's Google authorization, use [Google Account connections](https://myaccount.google.com/connections).

## Deploy to Vercel

Import the project from Git using the Next.js preset. Register `https://YOUR-VERCEL-DOMAIN/api/gmail/callback` on the Google OAuth client, then add the three `GOOGLE_*` environment variables in Vercel, using that callback as `GOOGLE_REDIRECT_URI`. Deploy and share the same domain with your friend. Each visitor connects their own Gmail account.

The app reports when the Gmail API accepts a message. Check Gmail Sent before retrying an unconfirmed send.
