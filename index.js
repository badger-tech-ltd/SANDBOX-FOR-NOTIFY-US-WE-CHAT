
/* =========================================================
   NOTIFYUS — MAIN APPLICATION JAVASCRIPT
   File: index.js

   Responsibilities:
   1. Firebase authentication
   2. User profile loading
   3. Unread notification count
   4. Notice Board loading
   5. Movable floating navigation
   6. Saving navigation preferences
   7. Create menu
   8. Search
========================================================= */


/* =========================================================
   1. FIREBASE IMPORTS
========================================================= */

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged
} from
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot
} from
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";


/* =========================================================
   2. FIREBASE CONFIGURATION

   Use the confirmed NotifyUs Firebase project.
========================================================= */

const firebaseConfig = {
  apiKey: "AIzaSyDpsMtyCLLzLHQ1tqdvgYczBqqNqTIuBUQ",
  authDomain: "notify-us-we-chat.firebaseapp.com",
  databaseURL: "https://notify-us-we-chat-default-rtdb.firebaseio.com",
  projectId: "notify-us-we-chat",
  storageBucket: "notify-us-we-chat.firebasestorage.app",
  messagingSenderId: "791536387032",
  appId: "1:791536387032:web:5a1aad497b4ebbc4a3e8ad",
  measurementId: "G-0PL9C5GG1W"
};


/* =========================================================
   3. INITIALISE FIREBASE
========================================================= */

const firebaseApp = initializeApp(firebaseConfig);

const auth = getAuth(firebaseApp);

const db = getFirestore(firebaseApp);


/* =========================================================
   4. GLOBAL APPLICATION VARIABLES
========================================================= */

let currentUser = null;

let unsubscribeNotifications = null;
let unsubscribeNotices = null;

let savePreferencesTimer = null;

let navigationPreferences = {
  side: "right",
  top: 50,
  order: [
    "menu",
    "events",
    "leisure",
    "reels",
    "meet"
  ]
};

const DEFAULT_AVATAR =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg"
         viewBox="0 0 100 100">
      <rect width="100" height="100" rx="50"
            fill="#eaf1ff"/>
      <circle cx="50" cy="36" r="19"
              fill="#092b68"/>
      <path d="M15 92c2-23 16-35 35-35s33 12 35 35"
            fill="#092b68"/>
    </svg>
  `);


/* =========================================================
   5. GET HTML ELEMENTS
========================================================= */

const appContainer =
  document.getElementById("app");

const appLoader =
  document.getElementById("appLoader");

const notificationBadge =
  document.getElementById("notificationBadge");

const headerProfilePhoto =
  document.getElementById("headerProfilePhoto");

const noticeBoard =
  document.getElementById("noticeBoard");

const floatingNavigation =
  document.getElementById("floatingNavigation");

const dockHandle =
  document.getElementById("dockHandle");

const createMenuOverlay =
  document.getElementById("createMenuOverlay");

const openCreateMenuButton =
  document.getElementById("openCreateMenu");

const closeCreateMenuButton =
  document.getElementById("closeCreateMenu");

const searchPanel =
  document.getElementById("searchPanel");

const openSearchButton =
  document.getElementById("openSearch");

const globalSearchForm =
  document.getElementById("globalSearchForm");

const globalSearchInput =
  document.getElementById("globalSearchInput");


/* =========================================================
   6. APPLICATION LOADING FUNCTIONS
========================================================= */

function showLoader() {

  document.body.classList.add("app-loading");

  if (appLoader) {
    appLoader.hidden = false;
  }

  if (appContainer) {
    appContainer.hidden = true;
  }

}


function showApplication() {

  document.body.classList.remove("app-loading");

  if (appLoader) {
    appLoader.hidden = true;
  }

  if (appContainer) {
    appContainer.hidden = false;
  }

}


function showError(message) {

  console.error("NotifyUs:", message);

}


/* =========================================================
   7. AUTHENTICATION CHECK

   If not logged in, redirect to login.html.
========================================================= */

showLoader();

onAuthStateChanged(auth, async (user) => {

  if (!user) {

    window.location.replace("login.html");

    return;

  }

  currentUser = user;

  try {

    await loadUserProfile();

    await loadNavigationPreferences();

    initialiseCreateMenu();

    initialiseSearch();

    initialiseFloatingNavigation();

    initialiseBottomNavigation();

    listenForNotifications();

    listenForNotices();

    showApplication();

  } catch (error) {

    console.error(
      "NotifyUs initialisation error:",
      error
    );

    /*
      Do not expose a partially loaded account
      as a successful application session.
    */

    if (error.code === "permission-denied") {

      showError(
        "Firebase permissions prevented the application from loading."
      );

    }

    showApplication();

  }

});


/* =========================================================
   8. LOAD USER PROFILE
========================================================= */

async function loadUserProfile() {

  if (!currentUser) return;

  try {

    const userRef = doc(
      db,
      "users",
      currentUser.uid
    );

    const userSnapshot = await getDoc(userRef);

    let photoURL =
      currentUser.photoURL || DEFAULT_AVATAR;

    if (userSnapshot.exists()) {

      const userData = userSnapshot.data();

      photoURL =
        userData.photoURL ||
        userData.avatarUrl ||
        currentUser.photoURL ||
        DEFAULT_AVATAR;

    }

    if (headerProfilePhoto) {

      headerProfilePhoto.src = photoURL;

      headerProfilePhoto.onerror = () => {
        headerProfilePhoto.src = DEFAULT_AVATAR;
      };

    }

  } catch (error) {

    console.error(
      "Could not load user profile:",
      error
    );

    if (headerProfilePhoto) {
      headerProfilePhoto.src =
        currentUser.photoURL || DEFAULT_AVATAR;
    }

  }

}


/* =========================================================
   9. LOAD NAVIGATION PREFERENCES
========================================================= */

async function loadNavigationPreferences() {

  if (!currentUser) return;

  try {

    const userRef = doc(
      db,
      "users",
      currentUser.uid
    );

    const snapshot = await getDoc(userRef);

    if (snapshot.exists()) {

      const userData = snapshot.data();

      if (userData.navigationPreferences) {

        const saved =
          userData.navigationPreferences;

        const allowedIds = [
          "menu",
          "events",
          "leisure",
          "reels",
          "meet"
        ];

        const savedOrder = Array.isArray(saved.order)
          ? saved.order.filter(id =>
              allowedIds.includes(id)
            )
          : [];

        const completeOrder = [
          ...savedOrder,
          ...allowedIds.filter(id =>
            !savedOrder.includes(id)
          )
        ];

        navigationPreferences = {

          side:
            saved.side === "left"
              ? "left"
              : "right",

          top:
            Number.isFinite(saved.top)
              ? Math.max(15, Math.min(85, saved.top))
              : 50,

          order: completeOrder

        };

      }

    }

  } catch (error) {

    console.error(
      "Could not load navigation preferences:",
      error
    );

  }

}


/* =========================================================
   10. SAVE NAVIGATION PREFERENCES
========================================================= */

function saveNavigationPreferences() {

  if (!currentUser) return;

  clearTimeout(savePreferencesTimer);

  savePreferencesTimer = setTimeout(async () => {

    try {

      const userRef = doc(
        db,
        "users",
        currentUser.uid
      );

      await updateDoc(userRef, {

        navigationPreferences: {
          side: navigationPreferences.side,
          top: navigationPreferences.top,
          order: navigationPreferences.order
        }

      });

    } catch (error) {

      /*
        Preferences can still be kept locally
        if Firestore permissions are not yet configured.
      */

      console.error(
        "Could not save navigation preferences:",
        error
      );

    }

  }, 700);

}


/* =========================================================
   11. LOCAL NAVIGATION PREFERENCES
========================================================= */

function saveLocalPreferences() {

  if (!currentUser) return;

  try {

    localStorage.setItem(

      `notifyus_navigation_${currentUser.uid}`,

      JSON.stringify(navigationPreferences)

    );

  } catch (error) {

    console.warn(
      "Local navigation preferences unavailable:",
      error
    );

  }

}


/* =========================================================
   12. APPLY FLOATING NAVIGATION PREFERENCES
========================================================= */

function applyNavigationPreferences() {

  if (!floatingNavigation) return;

  floatingNavigation.classList.remove(
    "dock-left",
    "dock-right"
  );

  floatingNavigation.classList.add(
    navigationPreferences.side === "left"
      ? "dock-left"
      : "dock-right"
  );

  floatingNavigation.style.top =
    `${navigationPreferences.top}%`;

  const buttons = [
    ...floatingNavigation.querySelectorAll(
      ".floating-nav-button"
    )
  ];

  navigationPreferences.order.forEach(id => {

    const button = buttons.find(
      item => item.dataset.navId === id
    );

    if (button) {
      floatingNavigation.appendChild(button);
    }

  });

}


/* =========================================================
   13. FLOATING NAVIGATION INITIALISATION
========================================================= */

function initialiseFloatingNavigation() {

  if (!floatingNavigation) return;

  applyNavigationPreferences();

  initialiseDockMovement();

  initialiseButtonReordering();

}


/* =========================================================
   14. MOVE DOCK LEFT AND RIGHT

   Drag the small handle to move the whole dock.
========================================================= */

function initialiseDockMovement() {

  if (!dockHandle || !floatingNavigation) return;

  let dragging = false;

  let startX = 0;
  let startY = 0;

  let initialTop = 50;

  dockHandle.addEventListener(
    "pointerdown",
    (event) => {

      dragging = true;

      startX = event.clientX;
      startY = event.clientY;

      initialTop =
        floatingNavigation.getBoundingClientRect().top;

      dockHandle.setPointerCapture(
        event.pointerId
      );

      event.preventDefault();

    }
  );


  dockHandle.addEventListener(
    "pointermove",
    (event) => {

      if (!dragging) return;

      const deltaY = event.clientY - startY;

      const newTop =
        initialTop + deltaY;

      const safeTop = Math.max(
        90,
        Math.min(
          window.innerHeight - 150,
          newTop
        )
      );

      const percentage =
        (safeTop / window.innerHeight) * 100;

      floatingNavigation.style.top =
        `${percentage}%`;

      navigationPreferences.top =
        Math.max(15, Math.min(85, percentage));

      /*
        The horizontal position is selected
        according to which half of the screen
        the user moves the dock into.
      */

      if (event.clientX < window.innerWidth / 2) {

        floatingNavigation.classList.remove(
          "dock-right"
        );

        floatingNavigation.classList.add(
          "dock-left"
        );

        navigationPreferences.side = "left";

      } else {

        floatingNavigation.classList.remove(
          "dock-left"
        );

        floatingNavigation.classList.add(
          "dock-right"
        );

        navigationPreferences.side = "right";

      }

    }
  );


  function finishDockMovement() {

    if (!dragging) return;

    dragging = false;

    saveLocalPreferences();

    saveNavigationPreferences();

  }


  dockHandle.addEventListener(
    "pointerup",
    finishDockMovement
  );

  dockHandle.addEventListener(
    "pointercancel",
    finishDockMovement
  );

}


/* =========================================================
   15. REARRANGE INDIVIDUAL FLOATING BUTTONS

   Drag a button over another button to
   change their order.
========================================================= */

function initialiseButtonReordering() {

  if (!floatingNavigation) return;

  const buttons = [
    ...floatingNavigation.querySelectorAll(
      ".floating-nav-button"
    )
  ];

  let draggedButton = null;

  buttons.forEach(button => {

    button.draggable = true;


    button.addEventListener(
      "dragstart",
      (event) => {

        draggedButton = button;

        button.classList.add("dragging");

        event.dataTransfer.effectAllowed =
          "move";

        event.dataTransfer.setData(
          "text/plain",
          button.dataset.navId
        );

      }
    );


    button.addEventListener(
      "dragover",
      (event) => {

        if (!draggedButton || draggedButton === button) {
          return;
        }

        event.preventDefault();

        button.classList.add("drag-over");

      }
    );


    button.addEventListener(
      "dragleave",
      () => {

        button.classList.remove("drag-over");

      }
    );


    button.addEventListener(
      "drop",
      (event) => {

        event.preventDefault();

        button.classList.remove("drag-over");

        if (
          !draggedButton ||
          draggedButton === button
        ) {
          return;
        }

        const parent =
          floatingNavigation;

        const children = [
          ...parent.querySelectorAll(
            ".floating-nav-button"
          )
        ];

        const draggedIndex =
          children.indexOf(draggedButton);

        const targetIndex =
          children.indexOf(button);

        if (draggedIndex < targetIndex) {

          button.after(draggedButton);

        } else {

          button.before(draggedButton);

        }

        updateNavigationOrder();

      }
    );


    button.addEventListener(
      "dragend",
      () => {

        button.classList.remove("dragging");

        document.querySelectorAll(
          ".floating-nav-button"
        ).forEach(item => {

          item.classList.remove(
            "dragging",
            "drag-over"
          );

        });

        draggedButton = null;

      }
    );

  });

}


/* =========================================================
   16. UPDATE NAVIGATION ORDER
========================================================= */

function updateNavigationOrder() {

  if (!floatingNavigation) return;

  navigationPreferences.order = [

    ...floatingNavigation.querySelectorAll(
      ".floating-nav-button"
    )

  ].map(button => button.dataset.navId);

  saveLocalPreferences();

  saveNavigationPreferences();

}


/* =========================================================
   17. CREATE MENU
========================================================= */

function initialiseCreateMenu() {

  if (
    !createMenuOverlay ||
    !openCreateMenuButton ||
    !closeCreateMenuButton
  ) {
    return;
  }


  function openCreateMenu() {

    createMenuOverlay.hidden = false;

    openCreateMenuButton.setAttribute(
      "aria-expanded",
      "true"
    );

    document.body.style.overflow = "hidden";

  }


  function closeCreateMenu() {

    createMenuOverlay.hidden = true;

    openCreateMenuButton.setAttribute(
      "aria-expanded",
      "false"
    );

    document.body.style.overflow = "";

  }


  openCreateMenuButton.addEventListener(
    "click",
    openCreateMenu
  );


  closeCreateMenuButton.addEventListener(
    "click",
    closeCreateMenu
  );


  createMenuOverlay.addEventListener(
    "click",
    (event) => {

      if (event.target === createMenuOverlay) {

        closeCreateMenu();

      }

    }
  );


  document.addEventListener(
    "keydown",
    (event) => {

      if (
        event.key === "Escape" &&
        !createMenuOverlay.hidden
      ) {

        closeCreateMenu();

      }

    }
  );

}


/* =========================================================
   18. SEARCH PANEL
========================================================= */

function initialiseSearch() {

  if (!openSearchButton || !searchPanel) {
    return;
  }


  openSearchButton.addEventListener(
    "click",
    () => {

      searchPanel.hidden =
        !searchPanel.hidden;

      if (!searchPanel.hidden) {

        globalSearchInput?.focus();

      }

    }
  );


  if (globalSearchForm) {

    globalSearchForm.addEventListener(
      "submit",
      (event) => {

        event.preventDefault();

        const searchTerm =
          globalSearchInput.value.trim();

        if (!searchTerm) return;

        window.location.href =
          `search.html?q=${encodeURIComponent(searchTerm)}`;

      }
    );

  }

}


/* =========================================================
   19. REAL-TIME NOTIFICATION COUNT
=========================================================

   Expected Firestore collection:

   notifications

   Example document:

   {
     userId: "FIREBASE_USER_UID",
     title: "New notice",
     message: "A new notice has been published.",
     isRead: false,
     createdAt: serverTimestamp()
   }

========================================================= */

function listenForNotifications() {

  if (!currentUser) return;

  if (unsubscribeNotifications) {
    unsubscribeNotifications();
  }

  const notificationsRef =
    collection(db, "notifications");

  const notificationsQuery = query(

    notificationsRef,

    where(
      "userId",
      "==",
      currentUser.uid
    ),

    where(
      "isRead",
      "==",
      false
    )

  );


  unsubscribeNotifications = onSnapshot(

    notificationsQuery,

    (snapshot) => {

      const unreadCount =
        snapshot.size;

      updateNotificationBadge(unreadCount);

    },

    (error) => {

      console.error(
        "Notification listener error:",
        error
      );

    }

  );

}


/* =========================================================
   20. UPDATE NOTIFICATION BADGE
========================================================= */

function updateNotificationBadge(count) {

  if (!notificationBadge) return;

  if (count > 0) {

    notificationBadge.hidden = false;

    notificationBadge.textContent =
      count > 99 ? "99+" : String(count);

    notificationBadge.setAttribute(
      "aria-label",
      `${count} unread notifications`
    );

  } else {

    notificationBadge.hidden = true;

    notificationBadge.textContent = "0";

  }

}


/* =========================================================
   21. REAL-TIME NOTICE BOARD
=========================================================

   Expected Firestore collection:

   notices

   Example document:

   {
     title: "University Announcement",
     message: "Important announcement.",
     status: "published",
     recipientIds: ["FIREBASE_USER_UID"],
     createdAt: serverTimestamp()
   }

   recipientIds contains the UIDs of the intended
   recipients. This is a simple initial audience
   model; organisation-based targeting can be
   expanded in the notices system.

========================================================= */

function listenForNotices() {

  if (!currentUser || !noticeBoard) return;

  if (unsubscribeNotices) {
    unsubscribeNotices();
  }

  const noticesRef =
    collection(db, "notices");

  const noticesQuery = query(

    noticesRef,

    where(
      "recipientIds",
      "array-contains",
      currentUser.uid
    ),

    where(
      "status",
      "==",
      "published"
    ),

    orderBy(
      "createdAt",
      "desc"
    ),

    limit(10)

  );


  unsubscribeNotices = onSnapshot(

    noticesQuery,

    (snapshot) => {

      renderNotices(snapshot.docs);

    },

    (error) => {

      console.error(
        "Notice Board listener error:",
        error
      );

      noticeBoard.innerHTML = `

        <div class="notice-loading">

          <p>
            Your Notice Board could not be loaded.
          </p>

          <small>
            Please check your connection or try again.
          </small>

        </div>

      `;

    }

  );

}


/* =========================================================
   22. DISPLAY NOTICES
========================================================= */

function renderNotices(documents) {

  if (!noticeBoard) return;

  if (documents.length === 0) {

    noticeBoard.innerHTML = `

      <div class="notice-loading">

        <div style="
          font-size: 35px;
          color: #12a9a0;
        ">
          ♧
        </div>

        <h3 style="
          color: #092b68;
          font-size: 17px;
        ">
          Your Notice Board is ready
        </h3>

        <p>
          New notices addressed to you will appear here.
        </p>

      </div>

    `;

    return;

  }


  noticeBoard.innerHTML = "";


  documents.forEach(documentSnapshot => {

    const notice =
      documentSnapshot.data();

    const card =
      document.createElement("article");

    card.className = "notice-card";


    const title =
      document.createElement("h3");

    title.textContent =
      notice.title || "Untitled notice";


    const message =
      document.createElement("p");

    message.textContent =
      notice.message || notice.body || "";


    const date =
      document.createElement("small");

    date.className = "notice-date";


    if (notice.createdAt?.toDate) {

      date.textContent =
        notice.createdAt.toDate().toLocaleString();

    } else {

      date.textContent = "Recently published";

    }


    card.appendChild(title);

    card.appendChild(message);

    card.appendChild(date);


    /*
      Open the full notice if a notice page
      supports the notice ID.
    */

    card.style.cursor = "pointer";

    card.addEventListener(
      "click",
      () => {

        window.location.href =
          `notice.html?id=${encodeURIComponent(documentSnapshot.id)}`;

      }
    );


    noticeBoard.appendChild(card);

  });

}


/* =========================================================
   23. BOTTOM NAVIGATION
========================================================= */

function initialiseBottomNavigation() {

  const navigationLinks =
    document.querySelectorAll(
      ".bottom-nav-button[data-nav-id]"
    );

  const currentPage =
    window.location.pathname.split("/").pop();


  navigationLinks.forEach(link => {

    const destination =
      link.getAttribute("href");

    if (destination === currentPage) {

      link.classList.add("active");

    } else {

      link.classList.remove("active");

    }

  });

}


/* =========================================================
   24. CLEAN UP REAL-TIME LISTENERS
========================================================= */

window.addEventListener(
  "pagehide",
  () => {

    if (unsubscribeNotifications) {
      unsubscribeNotifications();
    }

    if (unsubscribeNotices) {
      unsubscribeNotices();
    }

  }
);


/* =========================================================
   25. APPLICATION INITIALISATION COMPLETE
========================================================= */

console.log(
  "NotifyUs home page JavaScript loaded successfully."
);
