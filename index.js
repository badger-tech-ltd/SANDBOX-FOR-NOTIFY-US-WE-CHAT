<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#092b68" />
  <title>NotifyUsWeChat — Dashboard</title>
  <meta name="description" content="NotifyUsWeChat dashboard — your organisations, notices and notifications in one app." />

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  
  <!-- Link to separated CSS -->
  <link rel="stylesheet" href="index.css" />
</head>
<body>

  <!-- Boot splash -->
  <div id="boot" class="boot">
    <div class="spin"></div>
    <p>Loading NotifyUsWeChat…</p>
  </div>

  <div id="app" class="app" hidden>
    <header class="topbar">
      <button id="menuBtn" class="icon-btn" aria-label="Open menu" aria-expanded="false">
        <span></span><span></span><span></span>
      </button>
      
      <div id="brand" class="brand">
        <!-- Logo or text injected by JS -->
      </div>

      <div class="top-right">
        <button id="bellBtn" class="icon-btn bell" aria-label="Notifications">
          🔔<span id="bellDot" class="dot" hidden></span>
        </button>
        <div class="profile-wrap">
          <button id="profileBtn" class="avatar" aria-haspopup="true" aria-expanded="false">
            <span id="avatar">NU</span>
          </button>
          <div id="profileMenu" class="menu" hidden>
            <div class="menu-head">
              <strong id="pName">User</strong>
              <span id="pNick" class="meta">@user</span>
            </div>
            <button class="menu-item" data-soon="Profile settings">Profile settings</button>
            <button class="menu-item" data-soon="Privacy">Privacy &amp; safety</button>
            <button class="menu-item" data-soon="Help centre">Help centre</button>
            <button class="menu-item danger" data-action="logout">Log out</button>
          </div>
        </div>
      </div>
    </header>

    <div id="scrim" class="scrim" hidden></div>

    <nav class="sidenav" aria-label="Main navigation">
      <div class="side-head">
        <div class="logo-lg">NotifyUs<span>WeChat</span></div>
        <p class="tagline">Everything in one app.</p>
      </div>
      <ul class="nav-list">
        <li><button class="nav-item active" data-route="home">🏠 Dashboard</button></li>
        <li><button class="nav-item" data-soon="My Organisations">🏢 My Organisations</button></li>
        <li><button class="nav-item" data-soon="Notices">📢 Notices</button></li>
        <li><button class="nav-item" data-soon="Events">📅 Events</button></li>
        <li><button class="nav-item" data-soon="Jobs">💼 Jobs</button></li>
        <li><button class="nav-item" data-soon="Messages">💬 Messages</button></li>
        <li><button class="nav-item" data-soon="Settings">⚙️ Settings</button></li>
      </ul>
      <div class="side-foot">
        <button class="link-btn" data-soon="Help">Get help</button>
        <span class="copy">© <span id="year"></span> NotifyUsWeChat</span>
      </div>
    </nav>

    <main class="content">
      <section class="hero">
        <p class="eyebrow" id="today">Date</p>
        <h1 id="greet">Hello.</h1>
        <p class="lede">Your organisations, notices and updates — in one app.</p>
      </section>

      <section id="notifications" class="section">
        <div class="section-head">
          <h2>Notifications</h2>
          <button class="link-btn" data-soon="Notification centre">View all</button>
        </div>
        <div id="notif" class="panel"></div>
      </section>

      <section id="organisations" class="section">
        <div class="section-head">
          <h2>My Organisations</h2>
          <button class="link-btn" data-soon="All organisations">View all</button>
        </div>
        <div id="orgs" class="grid"></div>
      </section>

      <section id="announcements" class="section">
        <div class="section-head">
          <h2>Latest Notices</h2>
          <button class="link-btn" data-scroll="announcements" data-soon="All notices">View all</button>
        </div>
        <div id="ann" class="panel"></div>
      </section>
    </main>
  </div>

  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>

  <script>
    document.getElementById('year').textContent = new Date().getFullYear();
  </script>
  
  <!-- Link to separated JS -->
  <script type="module" src="index.js"></script>
</body>
</html>
