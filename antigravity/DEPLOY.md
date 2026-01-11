# Deployment Guide

Since this is a static React application built with Vite, you can easily host it on **Netlify** or **Render**. You only need to choose one platform.

## Prerequisites
1.  **Push your code to GitHub** (or GitLab/Bitbucket).
    *   Initialize git: `git init`
    *   Add files: `git add .`
    *   Commit: `git commit -m "Initial commit"`
    *   Create a repo on GitHub and push your code there.

---

## Option 1: Deploying to Netlify (Recommended)
Netlify is excellent for static sites like this one.

1.  Log in to [Netlify](https://www.netlify.com/).
2.  Click **"Add new site"** > **"Import from existing project"**.
3.  Select **GitHub** and authorize it.
4.  Choose your repository (`antigravity` or whatever you named it).
5.  **Configure the build settings**:
    *   **Build command**: `npm run build`
    *   **Publish directory**: `dist`
6.  Click **"Deploy site"**.

Netlify will build your project and give you a URL (e.g., `entropy-lab.netlify.app`).

---

## Option 2: Deploying to Render
Render is also a great option for static sites.

1.  Log in to [Render](https://render.com/).
2.  Click **"New"** > **"Static Site"**.
3.  Connect your **GitHub** account and select your repository.
4.  **Configure the settings**:
    *   **Name**: Choose a name for your site.
    *   **Branch**: `main` (or `master`).
    *   **Root Directory**: Leave blank (unless your app is in a subfolder).
    *   **Build Command**: `npm run build`
    *   **Publish Directory**: `dist`
5.  Click **"Create Static Site"**.

Render will build your project and deploy it.

---

## Important Note on Routing
If you add multiple pages (using React Router) in the future, you might need a `_redirects` file for Netlify or a rewrite rule for Render to handle client-side routing.

**For Netlify:**
Create a file named `public/_redirects` with this content:
```
/*  /index.html  200
```

**For Render:**
Go to your site settings > **Redirects/Rewrites** and add:
*   **Source**: `/*`
*   **Destination**: `/index.html`
*   **Action**: `Rewrite`
