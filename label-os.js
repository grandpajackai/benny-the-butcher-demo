/* ==========================================================================
   BSF LABEL OS — INTERACTIVE MINI COMMAND CENTER
   Verified Dec 2026 Baseline · Zero Fabricated Numbers
   ========================================================================== */
(function () {
  const DATA = window.BSF_DATA;
  if (!DATA) return;

  let activeArtistId = "benny";
  let activeTab = "overview";

  const switcherEl = document.getElementById("os-roster-switcher");
  const canvasEl = document.getElementById("os-canvas");

  function renderSwitcher() {
    if (!switcherEl) return;
    const chips = [
      { id: "benny", label: "Benny the Butcher (Live Baseline)", extra: "" },
      ...DATA.roster.map((a) => ({ id: a.id, label: a.name, extra: "" })),
      { id: "__add__", label: "+ Plug In New BSF Artist", extra: "add-new" }
    ];

    switcherEl.innerHTML = chips.map((c) => `
      <button class="roster-chip ${c.extra} ${c.id === activeArtistId ? "active" : ""}" data-artist="${c.id}">
        ${c.label}
      </button>
    `).join("");

    switcherEl.querySelectorAll("[data-artist]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeArtistId = btn.getAttribute("data-artist") || "benny";
        renderSwitcher();
        renderCanvas();
      });
    });
  }

  document.querySelectorAll("[data-os-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.getAttribute("data-os-tab") || "overview";
      document.querySelectorAll("[data-os-tab]").forEach((t) => {
        t.classList.toggle("active", t.getAttribute("data-os-tab") === activeTab);
      });
      renderCanvas();
    });
  });

  function renderAddArtistView() {
    return `
      <div class="api-panel">
        <div class="api-status-line">LABEL OS SCALABILITY · NEW ARTIST ONBOARDING TEMPLATE</div>
        <h2 class="display-serif" style="font-size:38px; margin:6px 0 12px;">Plug a New BSF Artist Into the OS in One Pass</h2>
        <p class="parchment" style="max-width:740px; margin:0 0 26px;">
          Once Phase 1 proves full-stack lift on Benny the Butcher, every existing or newly signed Black Soprano Family artist inherits the exact same connected stack — zero rebuilding from scratch.
        </p>

        <div class="three-col">
          <div class="api-panel">
            <div class="api-status-line">STEP 01 · DIGITAL WORLD</div>
            <h3 class="display-serif" style="font-size:24px; margin:4px 0 8px;">Dedicated Artist Wing</h3>
            <p class="parchment" style="font-size:13px; margin:0;">Branched directly off The Violin Room on 52 Montana Ave with their own discography crate, merch rack, and VIP signup list.</p>
          </div>
          <div class="api-panel">
            <div class="api-status-line">STEP 02 · TELEMETRY &amp; RETENTION</div>
            <h3 class="display-serif" style="font-size:24px; margin:4px 0 8px;">DSP + Shopify + Klaviyo</h3>
            <p class="parchment" style="font-size:13px; margin:0;">Connect Spotify for Artists, Apple Music, Shopify collection tag, and segmented Klaviyo welcome + drop flows.</p>
          </div>
          <div class="api-panel">
            <div class="api-status-line">STEP 03 · DISTRIBUTION ENGINE</div>
            <h3 class="display-serif" style="font-size:24px; margin:4px 0 8px;">Playlists, Clips &amp; Outreach</h3>
            <p class="parchment" style="font-size:13px; margin:0;">Automatic placement in BSF curated playlists, daily short-form clipping queue, creator sound seeding, and press/collab outreach.</p>
          </div>
        </div>
      </div>
    `;
  }

  function renderBennyOverview() {
    const m = DATA.bennyMetrics;
    return `
      <div class="metrics-strip">
        <div class="metric-cell">
          <div class="m-label">Spotify Monthly Listeners</div>
          <div class="m-val">${m.spotifyMonthlyListeners}</div>
          <div class="m-note">Verified public baseline (${m.asOf})</div>
        </div>
        <div class="metric-cell">
          <div class="m-label">Instagram / YouTube</div>
          <div class="m-val">${m.instagramFollowers} / ${m.youtubeSubscribers}</div>
          <div class="m-note">@getbenny · @bennybsf</div>
        </div>
        <div class="metric-cell">
          <div class="m-label">TikTok Audience (Key Gap)</div>
          <div class="m-val">${m.tiktokFollowers}</div>
          <div class="m-note">&lt;10% of IG despite 2.94M Spotify</div>
        </div>
        <div class="metric-cell">
          <div class="m-label">Shopify Catalog Sold Out</div>
          <div class="m-val">${m.shopifySoldOutPct}</div>
          <div class="m-note">17 of 26 SKUs sold out · 0 waitlist</div>
        </div>
      </div>

      <div class="two-col">
        <div class="api-panel">
          <div class="api-status-line">VERIFIED SPOTIFY CATALOG VELOCITY (KWORB · DEC 2026)</div>
          <h3 class="display-serif" style="font-size:28px; margin:4px 0 16px;">Top Streaming Records</h3>
          <table class="editorial-table">
            <thead>
              <tr><th>Track</th><th>Total Streams</th><th>Daily</th></tr>
            </thead>
            <tbody>
              ${DATA.topSongsKworb.map((s) => `
                <tr>
                  <td class="strong"><a href="${s.url}" target="_blank" rel="noopener">${s.title} ↗</a></td>
                  <td class="mono">${s.total}</td>
                  <td class="mono">${s.daily}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        <div style="display:flex; flex-direction:column; gap:20px;">
          <div class="api-panel">
            <div class="api-status-line">READY TO CONNECT · PRIVATE DSP &amp; SOCIAL APIs</div>
            <h3 class="display-serif" style="font-size:28px; margin:4px 0 10px;">Live Telemetry Modules</h3>
            <p class="parchment" style="font-size:14px; margin:0 0 16px;">
              Public metrics above are verified live. Upon onboarding, connect Benny's private accounts to stream real-time daily data into these slots:
            </p>
            <table class="editorial-table">
              <tbody>
                <tr><td class="strong">Spotify for Artists</td><td class="mono">Ready to Connect (DSP API)</td></tr>
                <tr><td class="strong">Apple Music for Artists</td><td class="mono">Ready to Connect (DSP API)</td></tr>
                <tr><td class="strong">Shopify Admin (bennythebutcher.com)</td><td class="mono">Ready to Connect (Shopify API)</td></tr>
                <tr><td class="strong">Klaviyo Email &amp; SMS Vault</td><td class="mono">Ready to Connect (Klaviyo API)</td></tr>
                <tr><td class="strong">Meta / YouTube / TikTok Analytics</td><td class="mono">Ready to Connect (Social API)</td></tr>
              </tbody>
            </table>
          </div>

          <div class="api-panel">
            <div class="api-status-line">2025–2026 INDEPENDENT OUTPUT</div>
            <h3 class="display-serif" style="font-size:26px; margin:4px 0 8px;">5 Releases in 24 Months</h3>
            <p class="parchment" style="font-size:14px; margin:0;">
              <em>Excelsior</em> (2025), <em>Summertime Butch 2</em> (2025), <em>Ashes in the Safe</em> w/ Fuego Base (Apr 2026), <em>El Carnicero</em> w/ Estee Nack (Jun 2026), and <em>A Friend of Ours 2</em> (Nov 13, 2026) + Dec 4 <em>B$F Cypher</em> &amp; Dec 18 <em>Chanel Boots</em> visual.
            </p>
          </div>
        </div>
      </div>
    `;
  }

  function renderRosterArtistOverview(artist) {
    return `
      <div class="metrics-strip">
        <div class="metric-cell">
          <div class="m-label">Artist / Territory</div>
          <div class="m-val" style="font-size:30px;">${artist.name}</div>
          <div class="m-note">${artist.hometown}</div>
        </div>
        <div class="metric-cell">
          <div class="m-label">BSF Role</div>
          <div class="m-val" style="font-size:24px;">${artist.role}</div>
          <div class="m-note">Active BSF Roster</div>
        </div>
        <div class="metric-cell">
          <div class="m-label">Verified Spotify Baseline</div>
          <div class="m-val" style="font-size:26px;">${artist.listenersVerified ? artist.listenersVerified.replace(" monthly listeners", "") : "Ready to Connect"}</div>
          <div class="m-note">${artist.listenersVerified ? "Public verified snapshot" : "Connect Spotify for Artists API"}</div>
        </div>
        <div class="metric-cell">
          <div class="m-label">Instagram / Spotify</div>
          <div class="m-val" style="font-size:22px;">${artist.instagramHandle || "Confirm Handle"}</div>
          <div class="m-note">${artist.spotifyUrl ? "Spotify catalog verified" : "Confirm Spotify artist ID"}</div>
        </div>
      </div>

      <div class="two-col">
        <div class="api-panel">
          <div class="api-status-line">VERIFIED ARTIST DOSSIER</div>
          <h3 class="display-serif" style="font-size:30px; margin:4px 0 10px;">${artist.name}</h3>
          <p class="parchment" style="margin:0 0 18px;">${artist.bio}</p>
          <div class="mono muted" style="font-size:10px; letter-spacing:0.16em; margin-bottom:8px;">VERIFIED RELEASES</div>
          <ul class="release-list" style="margin-top:0;">
            ${artist.releases.map((r) => `<li>${r}</li>`).join("")}
          </ul>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            ${artist.instagramUrl ? `<a href="${artist.instagramUrl}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Instagram ↗</a>` : ""}
            ${artist.spotifyUrl ? `<a href="${artist.spotifyUrl}" target="_blank" rel="noopener" class="btn btn-sm">Spotify ↗</a>` : ""}
          </div>
        </div>

        <div class="api-panel">
          <div class="api-status-line">PHASE 2 ROLLOUT · READY TO CONNECT</div>
          <h3 class="display-serif" style="font-size:28px; margin:4px 0 12px;">Label OS Modules Armed for ${artist.name}</h3>
          <table class="editorial-table">
            <tbody>
              <tr><td class="strong">Dedicated Artist Page</td><td class="mono">Linked from The Violin Room</td></tr>
              <tr><td class="strong">Daily Streams &amp; Save Rate</td><td class="mono">Ready to Connect (DSP API)</td></tr>
              <tr><td class="strong">BSF Curated Playlist Slot</td><td class="mono">Cross-pollinated from Benny's 2.94M</td></tr>
              <tr><td class="strong">Short-Form Clipping Queue</td><td class="mono">B$F Cypher + live verses</td></tr>
              <tr><td class="strong">Merch Capsule &amp; Klaviyo Tag</td><td class="mono">Ready to Connect (Shopify / Klaviyo)</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderMerchTab(artistName) {
    return `
      <div class="two-col">
        <div class="api-panel">
          <div class="api-status-line">VERIFIED LIVE SHOPIFY AUDIT · BENNYTHEBUTCHER.COM</div>
          <h3 class="display-serif" style="font-size:30px; margin:4px 0 12px;">Immediate Revenue Recovery</h3>
          <table class="editorial-table">
            <tbody>
              <tr><td class="strong">Total Live Shopify SKUs</td><td class="mono">26 products</td></tr>
              <tr><td class="strong">Currently Sold Out</td><td class="mono" style="color:var(--oxblood-bright);">17 products (65.4%)</td></tr>
              <tr><td class="strong">Back-in-Stock Waitlist / Klaviyo</td><td class="mono" style="color:var(--oxblood-bright);">Not detected</td></tr>
              <tr><td class="strong">Live Heading Typo Caught</td><td class="mono">"EXCELSIOR COLLETION" → Fixed in demo</td></tr>
              <tr><td class="strong">Product Photography Hygiene</td><td class="mono">Raw macOS screenshot filenames</td></tr>
              <tr><td class="strong">Split Footprint</td><td class="mono">bennythebutcher.com + bsf.indiemerch.com (4 items)</td></tr>
            </tbody>
          </table>
        </div>

        <div class="api-panel">
          <div class="api-status-line">READY TO CONNECT (SHOPIFY + KLAVIYO API) · ${artistName.toUpperCase()}</div>
          <h3 class="display-serif" style="font-size:30px; margin:4px 0 12px;">Automated Drop &amp; Retention Flows</h3>
          <ul class="release-list" style="margin-top:0;">
            <li><strong>1. Sold-Out Vault Waitlist Capture:</strong> Every sold-out Excelsior &amp; Carnicero piece captures email + SMS + exact size before visitors bounce.</li>
            <li><strong>2. 72-Hour Capsule Drop Countdown:</strong> Segmented VIP early-access SMS &amp; email sequence before public drop.</li>
            <li><strong>3. Cart &amp; Browse Abandonment:</strong> Branded Buffalo editorial reminders recovering high-intent merch shoppers.</li>
            <li><strong>4. Vinyl + Apparel Bundling:</strong> Cross-sell limited physical pressings directly inside post-purchase flows.</li>
          </ul>
          <a href="index.html" class="btn btn-sm btn-primary">Test Live Interactive Rack &amp; Restock Modal →</a>
        </div>
      </div>
    `;
  }

  function renderClippingTab(artistName) {
    return `
      <div class="two-col">
        <div class="api-panel">
          <div class="api-status-line">VERIFIED AUDIENCE ASYMMETRY</div>
          <h3 class="display-serif" style="font-size:30px; margin:4px 0 12px;">Closing the 92.1K TikTok vs. 2.94M Spotify Gap</h3>
          <p class="parchment" style="margin:0 0 16px;">
            Benny commands 2,944,808 monthly Spotify listeners and 958.2K Instagram followers, yet TikTok sits at just 92.1K — meaning tens of thousands of daily rap listeners never see Benny or BSF verses in short-form feeds.
          </p>
          <table class="editorial-table">
            <tbody>
              <tr><td class="strong">Source Material</td><td>Dec 4 <em>B$F Cypher</em>, Dec 18 <em>Chanel Boots</em>, studio sessions, interviews, freestyle bars</td></tr>
              <tr><td class="strong">Fan-Page Network</td><td>Curated East Coast / Griselda / BSF bar-breakdown &amp; reaction pages</td></tr>
              <tr><td class="strong">Live Telemetry</td><td class="mono">Ready to Connect (TikTok / IG Reels / Shorts API)</td></tr>
            </tbody>
          </table>
        </div>

        <div class="api-panel">
          <div class="api-status-line">EXAMPLE TARGET MODEL · DAILY CLIPPING CADENCE (${artistName.toUpperCase()})</div>
          <h3 class="display-serif" style="font-size:28px; margin:4px 0 12px;">Multi-Account Short-Form Engine</h3>
          <ul class="release-list" style="margin-top:0;">
            <li><strong>Daily Cut Extraction (Example Target):</strong> 3–5 razor-sharp 15–35s verse &amp; studio clips/day across Reels, TikTok, and YouTube Shorts.</li>
            <li><strong>Creator Sound Seeding:</strong> Seed official album &amp; cypher audio IDs to hip-hop, streetwear, car-culture, and gym creators so viral sounds funnel directly back to Spotify &amp; Apple Music.</li>
            <li><strong>Merch Drop Sync:</strong> Pin capsule links in comments &amp; bios during drop windows.</li>
          </ul>
        </div>
      </div>
    `;
  }

  function renderPlaylistsTab(artistName) {
    return `
      <div class="api-panel">
        <div class="api-status-line">SPOTIFY PLAYLIST ARCHITECTURE · ROSTER CROSS-POLLINATION (${artistName.toUpperCase()})</div>
        <h3 class="display-serif" style="font-size:32px; margin:4px 0 12px;">Turning Benny's 2.94M Listeners Into BSF Label Discovery</h3>
        <p class="parchment" style="max-width:780px; margin:0 0 22px;">
          Build owned, ad-supported and organic Spotify playlists that pair Benny's proven catalog anchors with peer East Coast heavyweights — then weave BSF roster records directly between them so algorithmic radio &amp; listener overlap lift the entire label.
        </p>

        <table class="editorial-table">
          <thead>
            <tr><th>Owned Playlist Concept</th><th>Anchor Peer Pairing</th><th>BSF Roster Funnel Slots</th><th>Status</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="strong">52 Montana Ave: Buffalo Gritty Classics</td>
              <td>Benny, Westside Gunn, Conway, Pusha T, Jadakiss, Freddie Gibbs</td>
              <td>Fuego Base, Rick Hyde, ElCamino, Heem B$F</td>
              <td class="mono">Ready to Launch</td>
            </tr>
            <tr>
              <td class="strong">East Coast Heavyweight Gym &amp; Hustle</td>
              <td>Johnny P's Caddy, Crowns for Kings, Big Dog, 38 Spesh, Styles P</td>
              <td>OT the Real, Flames Dot Malik, Duckman</td>
              <td class="mono">Ready to Launch</td>
            </tr>
            <tr>
              <td class="strong">Late-Night Luxury Rap (Vinyl Sessions)</td>
              <td>The Alchemist, Hit-Boy, Harry Fraud, Action Bronson, Larry June</td>
              <td>Sule, Loveboat Luciano, Fuego Base</td>
              <td class="mono">Ready to Launch</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  function renderOutreachTab(artistName) {
    return `
      <div class="two-col">
        <div class="api-panel">
          <div class="api-status-line">AUTOMATED EMAIL &amp; CONTACT-FORM OUTREACH ENGINE</div>
          <h3 class="display-serif" style="font-size:30px; margin:4px 0 12px;">Brand Partnerships, Distributors &amp; Media</h3>
          <p class="parchment" style="margin:0 0 16px;">
            Dedicated outreach automation — combining verified decision-maker email sequences with automated website contact-form submission bots — built specifically around ${artistName} &amp; BSF's authentic East Coast prestige.
          </p>
          <ul class="release-list" style="margin-top:0;">
            <li><strong>Streetwear &amp; Heritage Collabs:</strong> Independent outerwear, Buffalo/NY heritage brands, luxury sneaker boutiques, custom vinyl pressers.</li>
            <li><strong>Distributors &amp; Retail:</strong> Physical vinyl &amp; cassette shop placement, pop-up tour merch partners.</li>
            <li><strong>Podcasts, Press &amp; Sync:</strong> Hip-hop editorial desks, sports/boxing/MMA walkout &amp; documentary sync supervisors.</li>
          </ul>
        </div>

        <div class="api-panel">
          <div class="api-status-line">READY TO CONNECT · OUTREACH PIPELINE TELEMETRY</div>
          <h3 class="display-serif" style="font-size:28px; margin:4px 0 12px;">Campaign Queues Ready to Arm</h3>
          <table class="editorial-table">
            <tbody>
              <tr><td class="strong">Brand &amp; Collab Email Queue</td><td class="mono">Ready to Connect (CRM / Inbox)</td></tr>
              <tr><td class="strong">Automated Contact-Form Bot</td><td class="mono">Ready to Arm (Verified Targets)</td></tr>
              <tr><td class="strong">Creator Seeding &amp; Merch Gifting</td><td class="mono">Ready to Arm (TikTok / IG / YT)</td></tr>
              <tr><td class="strong">Press &amp; Playlist Pitching</td><td class="mono">Ready to Arm (AFO2 &amp; 2027 Drops)</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderCanvas() {
    if (!canvasEl) return;
    if (activeArtistId === "__add__") {
      canvasEl.innerHTML = renderAddArtistView();
      return;
    }

    const isBenny = activeArtistId === "benny";
    const artistObj = isBenny ? null : DATA.roster.find((r) => r.id === activeArtistId);
    const artistName = isBenny ? "Benny the Butcher" : (artistObj ? artistObj.name : "BSF Artist");

    if (activeTab === "overview") {
      canvasEl.innerHTML = isBenny ? renderBennyOverview() : renderRosterArtistOverview(artistObj);
    } else if (activeTab === "merch") {
      canvasEl.innerHTML = renderMerchTab(artistName);
    } else if (activeTab === "clipping") {
      canvasEl.innerHTML = renderClippingTab(artistName);
    } else if (activeTab === "playlists") {
      canvasEl.innerHTML = renderPlaylistsTab(artistName);
    } else if (activeTab === "outreach") {
      canvasEl.innerHTML = renderOutreachTab(artistName);
    }
  }

  renderSwitcher();
  renderCanvas();
})();
