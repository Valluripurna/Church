
    // ── HELPER ──
    const adminMedia = {
        escapeHtml(text) {
            if (!text) return '';
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        },

        readFileAsDataUrl(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = () => reject(new Error('Unable to read file'));
                reader.readAsDataURL(file);
            });
        },

        normalizeYoutubeId(input) {
            const value = String(input || '').trim();
            if (!value) return null;
            if (value.match(/^[a-zA-Z0-9_-]{11}$/)) return value;
            try {
                const parsed = new URL(value);
                const v = parsed.searchParams.get('v');
                if (v && v.match(/^[a-zA-Z0-9_-]{11}$/)) return v;
                if (parsed.hostname.includes('youtu.be')) {
                    const path = parsed.pathname.split('/').filter(Boolean);
                    if (path.length) {
                        const id = path[path.length - 1];
                        if (id.match(/^[a-zA-Z0-9_-]{11}$/)) return id;
                    }
                }
            } catch (_) { /* not a URL */ }
            const patterns = [
                /(?:youtube\.com\/watch\?v=)([^&]+)/,
                /(?:youtu\.be\/)([^?&]+)/,
                /(?:youtube\.com\/embed\/)([^?&]+)/,
                /(?:youtube\.com\/v\/)([^?&]+)/,
                /(?:youtube\.com\/shorts\/)([^?&]+)/,
                /^([a-zA-Z0-9_-]{11})$/
            ];
            for (const p of patterns) {
                const m = value.match(p);
                if (m && m[1]) return m[1];
            }
            return null;
        },

        youtubeWatchUrl(id) { return `https://www.youtube.com/watch?v=${id}`; },
        youtubeThumbnailUrl(id) { return `https://img.youtube.com/vi/${id}/hqdefault.jpg`; },

        formatDateLabel(dateValue) {
            const d = new Date(dateValue);
            if (isNaN(d.getTime())) return dateValue;
            return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        },

        formatTimeLabel(timeValue) {
            const d = new Date(`2000-01-01T${timeValue}`);
            if (isNaN(d.getTime())) return timeValue;
            return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        },

        // ── FILE VALIDATION ──
        validateImageFile(file) {
            const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
            const maxSize = 8 * 1024 * 1024; // 8 MB
            if (!allowedTypes.includes(file.type)) {
                throw new Error(`Invalid file format. Only JPG, PNG, and WEBP are allowed. Received: ${file.type}`);
            }
            if (file.size > maxSize) {
                throw new Error(`File too large. Maximum size is 8 MB. Received: ${(file.size / 1024 / 1024).toFixed(2)} MB`);
            }
            return true;
        },

        validateImageFiles(files) {
            for (let i = 0; i < files.length; i++) {
                this.validateImageFile(files[i]);
            }
            return true;
        }
    };

    // ── API BASE ──
    const API_BASE = '';
    const fetchOpts = { credentials: 'include' };

    // ── DATA ──
    let videos = [];
    let galleryItems = [];
    let events = []; // max 1

    // ── REFERENCES ──
    const videoGrid = document.getElementById('videoGrid');
    const featuredVideoCard = document.getElementById('featuredVideoCard');
    const galleryGrid = document.getElementById('galleryGrid');
    const eventGrid = document.getElementById('eventGrid');

    // ── MODAL INSTANCES ──
    const videoModalEl = document.getElementById('videoModal');
    const galleryModalEl = document.getElementById('galleryModal');
    const eventModalEl = document.getElementById('eventModal');
    const videoModal = new bootstrap.Modal(videoModalEl);
    const galleryModal = new bootstrap.Modal(galleryModalEl);
    const eventModal = new bootstrap.Modal(eventModalEl);

    // ── VIDEO MODAL ──
    const videoUrlInput = document.getElementById('videoUrl');
    const videoChannelInput = document.getElementById('videoChannel');
    const videoDescriptionInput = document.getElementById('videoDescription');
    const videoDateInput = document.getElementById('videoDate');
    const videoPreview = document.getElementById('videoPreview');
    const videoPreviewImg = videoPreview.querySelector('img');
    let editingVideoId = null;

    // ── GALLERY MODAL ──
    const galleryFilesInput = document.getElementById('galleryFiles');
    const galleryPreviews = document.getElementById('galleryPreviews');

    // ── EVENT MODAL (simplified) ──
    const eventImageFileInput = document.getElementById('eventImageFile');
    const eventImagePreview = document.getElementById('eventImagePreview');
    const eventImagePreviewImg = eventImagePreview.querySelector('img');
    const eventLimitWarning = document.getElementById('eventLimitWarning');
    const eventLimitNotice = document.getElementById('eventLimitNotice');
    let editingEventId = null;

    // ── DASHBOARD REFS ──
    const statVideos = document.getElementById('statVideos');
    const statGallery = document.getElementById('statGallery');
    const statEvents = document.getElementById('statEvents');
    const statAdminUsers = document.getElementById('statAdminUsers');
    const dashboardRecentVideos = document.getElementById('dashboardRecentVideos');

    // ── ADMIN USERS (managed by admin-management.js) ──

    // ── SECTION NAVIGATION ──
    const sections = {
        dashboard: document.getElementById('section-dashboard'),
        videos: document.getElementById('section-videos'),
        gallery: document.getElementById('section-gallery'),
        events: document.getElementById('section-events'),
        'admin-users': document.getElementById('section-admin-users'),
        'audit-logs': document.getElementById('section-audit-logs'),
    };

    const pageTitle = document.getElementById('pageTitle');
    const pageSubtitle = document.getElementById('pageSubtitle');

    const sectionTitles = {
        dashboard: { title: 'Dashboard', sub: 'Overview of ministry content and shortcuts.' },
        videos: { title: 'YouTube Videos', sub: 'Manage sermon recordings and ministry uploads.' },
        gallery: { title: 'Photo Gallery', sub: 'Show church services, fellowship moments, and ministry highlights.' },
        events: { title: 'Events', sub: 'Plan services, conferences, and ministry gatherings.' },
        'admin-users': { title: 'Admin Users', sub: 'Invite and manage admin accounts with role-based permissions.' },
        'audit-logs': { title: 'Audit Logs', sub: 'Track all admin actions and system activity.' },
    };

    function showSection(name) {
        Object.keys(sections).forEach(key => sections[key].classList.remove('active'));
        if (sections[name]) sections[name].classList.add('active');

        document.querySelectorAll('#sidebarNav .nav-link').forEach(link => {
            link.classList.remove('active');
            if (link.dataset.section === name) link.classList.add('active');
        });

        const info = sectionTitles[name] || sectionTitles.dashboard;
        pageTitle.innerHTML = `${info.title} <small>${info.sub.split('.')[0] || ''}</small>`;
        pageSubtitle.textContent = info.sub;

        if (name === 'admin-users') loadAdmins();
        if (name === 'audit-logs') loadAuditLogs();

        updateAllCounters();
    }

    // ── SIDEBAR CLICKS ──
    document.querySelectorAll('#sidebarNav .nav-link[data-section]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.dataset.section;
            if (section) showSection(section);
        });
    });

    // Quick action buttons
    document.querySelectorAll('[data-section]').forEach(el => {
        el.addEventListener('click', function(e) {
            const section = this.dataset.section;
            if (section && sections[section]) {
                e.preventDefault();
                showSection(section);
            }
        });
    });

    // ── LOGOUT ──
    document.getElementById('logoutLink').addEventListener('click', async function(e) {
        e.preventDefault();
        if (!confirm('Are you sure you want to logout?')) return;
        try {
            await AdminAPI.logout();
        } catch (_) {}
        window.location.href = '/adminpage/login';
    });

    // ── UPDATE COUNTERS ──
    function updateAllCounters() {
        const total = videos.length + galleryItems.length + events.length;
        document.getElementById('contentCountBadge').innerHTML =
            `<i class="bi bi-database me-1"></i> ${total} items`;

        statVideos.textContent = videos.length;
        statGallery.textContent = galleryItems.length;
        statEvents.textContent = events.length;

        document.getElementById('videoCountBadge').innerHTML =
            `<i class="bi bi-play-circle me-1"></i> ${videos.length} videos`;
        document.getElementById('galleryCountBadge').innerHTML =
            `<i class="bi bi-images me-1"></i> ${galleryItems.length} images`;
        document.getElementById('eventCountBadge').innerHTML =
            `<i class="bi bi-calendar-event me-1"></i> ${events.length} events`;

        if (eventLimitNotice) {
            if (events.length > 0) {
                eventLimitNotice.classList.remove('d-none');
            } else {
                eventLimitNotice.classList.add('d-none');
            }
        }

        updateDashboardRecentVideos();
    }

    function updateDashboardRecentVideos() {
        if (!dashboardRecentVideos) return;
        if (!videos.length) {
            dashboardRecentVideos.innerHTML = '<p class="text-secondary mb-0">No videos uploaded yet.</p>';
            return;
        }

        const recent = videos.slice(0, 5);
        dashboardRecentVideos.innerHTML = recent.map(v => {
            const vid = adminMedia.normalizeYoutubeId(v.videoUrl);
            return `
                    <div class="recent-video-item">
                        <div class="recent-video-thumb">
                            <img src="${adminMedia.youtubeThumbnailUrl(vid)}" alt="${adminMedia.escapeHtml(v.title)}" />
                        </div>
                        <div class="recent-video-info">
                            <h6>${adminMedia.escapeHtml(v.title)}</h6>
                            <small>${adminMedia.escapeHtml(v.channel)} · ${adminMedia.escapeHtml(v.date)}</small>
                        </div>
                        <a href="${adminMedia.youtubeWatchUrl(vid)}" target="_blank" rel="noopener" class="btn btn-outline-custom btn-sm">Watch</a>
                    </div>
                `;
        }).join('');
    }

    // ═══════════════════════════════════════════════
    //  RATE LIMIT + LOADING HELPER
    // ═══════════════════════════════════════════════

    function setButtonLoading(buttonId, loading, customText = null) {
        const btn = document.getElementById(buttonId);
        if (!btn) return;
        if (loading) {
            btn.disabled = true;
            btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> ${customText || 'Saving...'}`;
        } else {
            btn.disabled = false;
            const labels = {
                saveVideoBtn: 'Save Video',
                saveGalleryBtn: 'Upload Photos',
                saveEventBtn: 'Save Event'
            };
            btn.innerHTML = labels[buttonId] || 'Save';
        }
    }

    function withRateLimit(fn, buttonId, cooldownMs = 3000, loadingText = null) {
        let lastClick = 0;
        let isRunning = false;
        return async function(...args) {
            if (isRunning) return;
            const now = Date.now();
            if (now - lastClick < cooldownMs) {
                // Briefly show a feedback
                const btn = document.getElementById(buttonId);
                if (btn) {
                    const original = btn.innerHTML;
                    btn.innerHTML = '⏳ Please wait...';
                    btn.disabled = true;
                    setTimeout(() => {
                        btn.innerHTML = original;
                        btn.disabled = false;
                    }, 1500);
                }
                return;
            }
            lastClick = now;
            isRunning = true;
            setButtonLoading(buttonId, true, loadingText);
            try {
                await fn.apply(this, args);
            } catch (error) {
                console.error(error);
                const msg = error.message || 'Operation failed.';
                if (window.AdminAPI && AdminAPI.showToast) AdminAPI.showToast(msg, 'error');
                else alert(msg);
            } finally {
                isRunning = false;
                setTimeout(() => {
                    setButtonLoading(buttonId, false);
                }, 500);
            }
        };
    }

    // ═══════════════════════════════════════════════
    //  VIDEOS — MONGODB BACKEND
    // ═══════════════════════════════════════════════

    async function fetchVideos() {
        try {
            const res = await fetch(`${API_BASE}/api/videos`, fetchOpts);
            const data = await res.json();
            videos = data.videos || [];
            renderVideos();
        } catch (err) {
            console.error('Failed to load videos:', err);
            featuredVideoCard.innerHTML = `
                    <div class="text-danger small">
                        <i class="bi bi-exclamation-triangle me-1"></i>
                        Failed to load videos. Make sure the server is running.
                    </div>
                `;
            videoGrid.innerHTML = '';
            updateAllCounters();
        }
    }

    async function saveVideoToBackend(videoData) {
        const isEdit = !!videoData.id;
        const url = isEdit ? `${API_BASE}/api/videos/${videoData.id}` : `${API_BASE}/api/videos`;
        const method = isEdit ? 'PUT' : 'POST';
        const body = { ...videoData };
        delete body.id;

        const res = await fetch(url, {
            method,
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.message || 'Failed to save video');
        return result;
    }

    async function deleteVideoFromBackend(id) {
        const res = await fetch(`${API_BASE}/api/videos/${id}`, { method: 'DELETE', credentials: 'include' });
        const result = await res.json();
        if (!res.ok) throw new Error(result.message || 'Failed to delete video');
        return result;
    }

    function renderVideos() {
        if (!videos.length) {
            featuredVideoCard.innerHTML = `
                    <div class="empty-state">
                        <i class="bi bi-youtube"></i>
                        <h6>No videos yet</h6>
                        <p class="text-secondary mb-0">Click "Add Video" to upload your first YouTube video.</p>
                    </div>
                `;
            videoGrid.innerHTML = '';
            updateAllCounters();
            return;
        }

        const featured = videos[0];
        const fid = adminMedia.normalizeYoutubeId(featured.videoUrl);
        featuredVideoCard.innerHTML = `
                <div class="row g-3 align-items-center">
                    <div class="col-md-5">
                        <a href="${adminMedia.youtubeWatchUrl(fid)}" target="_blank" rel="noopener">
                            <div class="video-wrapper">
                                <img src="${adminMedia.youtubeThumbnailUrl(fid)}" alt="${adminMedia.escapeHtml(featured.title)}" />
                            </div>
                        </a>
                    </div>
                    <div class="col-md-7">
                        <h6 class="fw-semibold mb-1">${adminMedia.escapeHtml(featured.title)}</h6>
                        <small class="text-secondary d-block mb-2"><i class="bi bi-person me-1"></i> ${adminMedia.escapeHtml(featured.channel)}</small>
                        <p class="text-secondary mb-2">${adminMedia.escapeHtml(featured.description)}</p>
                        <small class="text-secondary d-block mb-3"><i class="bi bi-calendar me-1"></i> ${adminMedia.escapeHtml(featured.date)}</small>
                        <div class="d-flex flex-wrap gap-2">
                            <button class="btn btn-primary-custom btn-sm" onclick="editVideo('${featured._id}')">Edit</button>
                            <button class="btn btn-danger-custom btn-sm" onclick="deleteVideo('${featured._id}')"><i class="bi bi-trash"></i> Delete</button>
                            <a class="btn btn-outline-custom btn-sm" href="${adminMedia.youtubeWatchUrl(fid)}" target="_blank" rel="noopener">Watch</a>
                        </div>
                    </div>
                </div>
            `;

        const remaining = videos.slice(1);
        videoGrid.innerHTML = remaining.map(v => {
            const vid = adminMedia.normalizeYoutubeId(v.videoUrl);
            return `
                    <div class="col-md-4">
                        <div class="card h-100">
                            <a href="${adminMedia.youtubeWatchUrl(vid)}" target="_blank" rel="noopener">
                                <img src="${adminMedia.youtubeThumbnailUrl(vid)}" alt="${adminMedia.escapeHtml(v.title)}" class="card-img-top" style="height:200px;object-fit:cover;" />
                            </a>
                            <div class="card-body">
                                <h6 class="fw-semibold mb-1">${adminMedia.escapeHtml(v.title)}</h6>
                                <small class="text-secondary d-block mb-1"><i class="bi bi-person me-1"></i> ${adminMedia.escapeHtml(v.channel)}</small>
                                <p class="small text-secondary mb-2">${adminMedia.escapeHtml(v.description)}</p>
                                <small class="text-secondary d-block"><i class="bi bi-calendar me-1"></i> ${adminMedia.escapeHtml(v.date)}</small>
                                <div class="mt-3 d-flex gap-2">
                                    <button class="btn btn-primary-custom btn-sm flex-grow-1" onclick="editVideo('${v._id}')">Edit</button>
                                    <button class="btn btn-danger-custom btn-sm flex-grow-1" onclick="deleteVideo('${v._id}')"><i class="bi bi-trash"></i></button>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
        }).join('');

        updateAllCounters();
    }

    function openVideoModal(video = null) {
        editingVideoId = video ? video._id : null;
        document.getElementById('videoModalTitle').textContent = video ? 'Edit YouTube Video' : 'Add YouTube Video';
        videoUrlInput.value = video ? video.videoUrl : '';
        videoChannelInput.value = video ? video.channel : '';
        videoDescriptionInput.value = video ? video.description : '';
        videoDateInput.value = video ? (video.dateRaw || '') : '';
        videoPreview.style.display = 'none';
        if (video && video.videoUrl) {
            const id = adminMedia.normalizeYoutubeId(video.videoUrl);
            if (id) {
                videoPreviewImg.src = adminMedia.youtubeThumbnailUrl(id);
                videoPreview.style.display = 'block';
            }
        }
        videoModal.show();
    }

    // ── SAVE VIDEO (with rate limit + loading) ──
    const saveVideoWithLimit = withRateLimit(async function() {
        const url = videoUrlInput.value.trim();
        const channel = videoChannelInput.value.trim();
        const description = videoDescriptionInput.value.trim();
        const date = videoDateInput.value;

        const videoId = adminMedia.normalizeYoutubeId(url);
        if (!videoId) { throw new Error('Please enter a valid YouTube URL or video ID.'); }
        if (!channel) { throw new Error('Please enter a channel name.'); }
        if (!date) { throw new Error('Please select a date.'); }

        const title = `Video from ${channel}`;
        const videoData = {
            title: title,
            videoUrl: adminMedia.youtubeWatchUrl(videoId),
            channel: channel,
            description: description,
            date: adminMedia.formatDateLabel(date),
            dateRaw: date
        };
        if (editingVideoId) videoData.id = editingVideoId;

        await saveVideoToBackend(videoData);
        await fetchVideos();
        videoModal.hide();
    }, 'saveVideoBtn', 3000, 'Saving Video...');

    window.editVideo = function(id) {
        const v = videos.find(x => x._id === id);
        if (v) openVideoModal(v);
    };

    // ── DELETE VIDEO (with optimistic update + 404 handling) ──
window.deleteVideo = async function(id) {
    if (!confirm('Are you sure you want to delete this video?')) return;

    // 1. Optimistically remove from local array and re-render
    const videoIndex = videos.findIndex(v => v._id === id);
    if (videoIndex > -1) {
        videos.splice(videoIndex, 1);
        renderVideos();
        updateAllCounters();
    }

    try {
        const res = await fetch(`${API_BASE}/api/videos/${id}`, {
            method: 'DELETE',
            credentials: 'include',
        });

        if (res.status === 404) {
            // Video already gone – just refresh from server to be safe
            console.log('Video already deleted on server, refreshing list...');
            await fetchVideos();
            return;
        }

        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Delete failed (${res.status}): ${text.substring(0, 80)}`);
        }

        // Success – refresh from server to get the latest list
        await fetchVideos();
    } catch (err) {
        console.error('Delete video error:', err);
        // Re-fetch to restore correct state if anything went wrong
        await fetchVideos();
        alert('Failed to delete video: ' + err.message);
    }
};



    videoUrlInput.addEventListener('input', function() {
        const id = adminMedia.normalizeYoutubeId(this.value);
        if (id) {
            videoPreviewImg.src = adminMedia.youtubeThumbnailUrl(id);
            videoPreview.style.display = 'block';
        } else {
            videoPreview.style.display = 'none';
        }
    });

    // ═══════════════════════════════════════════════
    //  GALLERY (Cloudinary)
    // ═══════════════════════════════════════════════

    async function fetchGallery() {
        try {
            const res = await fetch(`${API_BASE}/api/gallery`, fetchOpts);
            if (!res.ok) throw new Error('Failed to fetch gallery');
            const data = await res.json();
            galleryItems = data.images || [];
            renderGallery();
        } catch (err) {
            console.error(err);
            galleryItems = [];
            renderGallery();
        }
    }

    function renderGallery() {
        if (!galleryItems.length) {
            galleryGrid.innerHTML = `
                <div class="col-12">
                    <div class="empty-state">
                        <i class="bi bi-images"></i>
                        <h6>No photos yet</h6>
                        <p class="text-secondary mb-0">Click "Upload Photos" to add images to the gallery.</p>
                    </div>
                </div>
            `;
            updateAllCounters();
            return;
        }

        galleryGrid.innerHTML = galleryItems.map(item => `
            <div class="col-md-3 col-sm-4 col-6">
                <div class="card h-100">
                    <a href="${item.src}" target="_blank" rel="noopener" class="gallery-item d-block">
                        <img src="${item.src}" alt="Gallery image" loading="lazy" />
                        <div class="overlay"><i class="bi bi-eye"></i></div>
                    </a>
                    <div class="card-body p-3">
                        <div class="d-flex gap-2">
                            <button class="btn btn-danger-custom btn-sm flex-grow-1" onclick="deleteGalleryItem('${item._id}')">
                                <i class="bi bi-trash me-1"></i> Delete
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');

        updateAllCounters();
    }

    function openGalleryModal() {
        galleryFilesInput.value = '';
        galleryPreviews.innerHTML = '';
        galleryPreviews.style.display = 'none';
        galleryModal.show();
    }

    galleryFilesInput.addEventListener('change', async function() {
        galleryPreviews.innerHTML = '';
        const files = Array.from(this.files || []);
        if (files.length) {
            try {
                adminMedia.validateImageFiles(files);
                galleryPreviews.style.display = 'flex';
                for (const file of files) {
                    const dataUrl = await adminMedia.readFileAsDataUrl(file);
                    const img = document.createElement('img');
                    img.src = dataUrl;
                    img.alt = 'Preview';
                    img.style.cssText = 'width:80px;height:80px;object-fit:cover;border-radius:8px;border:2px solid #eaf1ff;';
                    galleryPreviews.appendChild(img);
                }
            } catch (err) {
                alert(err.message);
                this.value = '';
                galleryPreviews.style.display = 'none';
            }
        } else {
            galleryPreviews.style.display = 'none';
        }
    });

    // ── SAVE GALLERY (with rate limit + loading) ──
    const saveGalleryWithLimit = withRateLimit(async function() {
        const fileInput = document.getElementById('galleryFiles');
        const files = fileInput.files;
        if (!files || files.length === 0) {
            throw new Error('Please select at least one photo to upload.');
        }

        // Validate all files
        adminMedia.validateImageFiles(files);

        const formData = new FormData();
        for (let i = 0; i < files.length; i++) {
            formData.append('images', files[i]);
        }

        const res = await fetch(`${API_BASE}/api/gallery`, {
            method: 'POST',
            credentials: 'include',
            body: formData,
        });
        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Upload failed: ${text.substring(0, 80)}`);
        }
        const data = await res.json();
        galleryItems = data.images || [];
        renderGallery();
        galleryModal.hide();
        fileInput.value = '';
        galleryPreviews.innerHTML = '';
        galleryPreviews.style.display = 'none';
    }, 'saveGalleryBtn', 3000, 'Uploading...');

    window.deleteGalleryItem = async function(id) {
    if (!confirm('Delete this image?')) return;

    // Optimistically remove
    const index = galleryItems.findIndex(item => item._id === id);
    if (index > -1) {
        galleryItems.splice(index, 1);
        renderGallery();
        updateAllCounters();
    }

    try {
        const res = await fetch(`${API_BASE}/api/gallery/${id}`, {
            method: 'DELETE',
            credentials: 'include',
        });

        if (res.status === 404) {
            console.log('Image already deleted on server, refreshing...');
            await fetchGallery();
            return;
        }

        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Delete failed (${res.status}): ${text.substring(0, 80)}`);
        }

        await fetchGallery();
    } catch (err) {
        console.error('Delete gallery error:', err);
        await fetchGallery();
        alert('Failed to delete image: ' + err.message);
    }
};
    // ═══════════════════════════════════════════════
    //  EVENTS (Cloudinary – single event)
    // ═══════════════════════════════════════════════

    async function fetchEvents() {
        try {
            const res = await fetch(`${API_BASE}/api/events`, fetchOpts);
            if (!res.ok) throw new Error('Failed to fetch event');
            const data = await res.json();
            events = data.event ? [data.event] : [];
            renderEvents();
        } catch (err) {
            console.error(err);
            events = [];
            renderEvents();
        }
    }

    function renderEvents() {
        if (!events.length) {
            eventGrid.innerHTML = `
                <div class="col-12">
                    <div class="empty-state">
                        <i class="bi bi-calendar-event"></i>
                        <h6>No event scheduled</h6>
                        <p class="text-secondary mb-0">Click "Add Event" to upload an event image.<br>
                        <small class="text-muted">Only <strong>one</strong> event can be active at a time.</small></p>
                    </div>
                </div>
            `;
            document.getElementById('addEventButton').disabled = false;
            updateAllCounters();
            return;
        }

        const e = events[0];
        eventGrid.innerHTML = `
            <div class="col-lg-8 mx-auto">
                <div class="event-card">
                    ${e.image ? `<img src="${e.image}" alt="Event image" />` : ''}
                    <div class="mt-3 d-flex justify-content-end gap-2">
                        <button class="btn btn-primary-custom btn-sm" onclick="editEvent('${e._id}')">Edit</button>
                        <button class="btn btn-danger-custom btn-sm" onclick="deleteEvent('${e._id}')">
                            <i class="bi bi-trash me-1"></i> Delete Event
                        </button>
                    </div>
                    <div class="mt-2 text-muted small">
                        <i class="bi bi-info-circle"></i> Only one event can be active at a time.
                        Delete this event to add a new one.
                    </div>
                </div>
            </div>
        `;

        document.getElementById('addEventButton').disabled = true;
        updateAllCounters();
    }

    function openEventModal(event = null) {
        if (events.length > 0 && (event === null || event._id !== events[0]._id)) {
            eventLimitWarning.classList.remove('d-none');
            document.querySelectorAll('#eventModal .modal-body input').forEach(el => el.disabled = true);
            document.getElementById('saveEventBtn').disabled = true;
        } else {
            eventLimitWarning.classList.add('d-none');
            document.querySelectorAll('#eventModal .modal-body input').forEach(el => el.disabled = false);
            document.getElementById('saveEventBtn').disabled = false;
        }

        editingEventId = event ? event._id : null;
        document.getElementById('eventModalTitle').textContent = event ? 'Edit Event' : 'Add Event';
        eventImageFileInput.value = '';
        eventImagePreview.style.display = 'none';

        if (event && event.image) {
            eventImagePreviewImg.src = event.image;
            eventImagePreview.style.display = 'block';
        }

        eventModal.show();
    }

    eventImageFileInput.addEventListener('change', async function() {
        const file = this.files && this.files[0];
        if (file) {
            try {
                adminMedia.validateImageFile(file);
                const dataUrl = await adminMedia.readFileAsDataUrl(file);
                eventImagePreviewImg.src = dataUrl;
                eventImagePreview.style.display = 'block';
            } catch (err) {
                alert(err.message);
                this.value = '';
                eventImagePreview.style.display = 'none';
            }
        } else {
            eventImagePreview.style.display = 'none';
        }
    });

    // ── SAVE EVENT (with rate limit + loading) ──
    const saveEventWithLimit = withRateLimit(async function() {
        const fileInput = document.getElementById('eventImageFile');
        const file = fileInput.files && fileInput.files[0];
        if (!file) {
            throw new Error('Please select an image for the event.');
        }

        adminMedia.validateImageFile(file);

        const formData = new FormData();
        formData.append('image', file);

        const res = await fetch(`${API_BASE}/api/events`, {
            method: 'POST',
            credentials: 'include',
            body: formData,
        });
        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Upload failed: ${text.substring(0, 80)}`);
        }
        const data = await res.json();
        events = data.event ? [data.event] : [];
        renderEvents();
        eventModal.hide();
        fileInput.value = '';
        eventImagePreview.style.display = 'none';
    }, 'saveEventBtn', 3000, 'Uploading Event...');

    window.deleteEvent = async function(id) {
    if (!confirm('Are you sure you want to delete this event?')) return;

    // Optimistically clear the event
    events = [];
    renderEvents();
    document.getElementById('addEventButton').disabled = false;
    updateAllCounters();

    try {
        const res = await fetch(`${API_BASE}/api/events/${id}`, {
            method: 'DELETE',
            credentials: 'include',
        });

        if (res.status === 404) {
            console.log('Event already deleted on server, refreshing...');
            await fetchEvents();
            return;
        }

        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Delete failed (${res.status}): ${text.substring(0, 80)}`);
        }

        await fetchEvents();
    } catch (err) {
        console.error('Delete event error:', err);
        await fetchEvents();
        alert('Failed to delete event: ' + err.message);
    }
};
    window.editEvent = function(id) {
        const e = events.find(x => x._id === id);
        if (e) {
            eventImagePreviewImg.src = e.image;
            eventImagePreview.style.display = 'block';
            editingEventId = e._id;
            document.getElementById('eventModalTitle').textContent = 'Edit Event';
            document.getElementById('saveEventBtn').disabled = false;
            eventLimitWarning.classList.add('d-none');
            eventModal.show();
        }
    };

    // ═══════════════════════════════════════════════
    //  MODAL CLEANUP (prevents frozen UI after close)
    // ═══════════════════════════════════════════════
    function cleanupModalState() {
        document.body.classList.remove('modal-open');
        document.body.style.removeProperty('overflow');
        document.body.style.removeProperty('padding-right');
        document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
    }
    [videoModalEl, galleryModalEl, eventModalEl,
     document.getElementById('inviteAdminModal'),
     document.getElementById('editAdminModal'),
     document.getElementById('viewAdminModal')
    ].filter(Boolean).forEach(el => {
        el.addEventListener('hidden.bs.modal', cleanupModalState);
    });

    // ═══════════════════════════════════════════════
    //  BUTTON BINDINGS (with rate-limited versions)
    // ═══════════════════════════════════════════════

    document.getElementById('addVideoButton').addEventListener('click', () => openVideoModal());
    document.getElementById('saveVideoBtn').addEventListener('click', saveVideoWithLimit);

    document.getElementById('addImageButton').addEventListener('click', () => openGalleryModal());
    document.getElementById('saveGalleryBtn').addEventListener('click', saveGalleryWithLimit);

    document.getElementById('addEventButton').addEventListener('click', () => {
        if (events.length > 0) {
            alert('You already have an event. Please delete the current event before adding a new one.');
            return;
        }
        openEventModal();
    });
    document.getElementById('saveEventBtn').addEventListener('click', saveEventWithLimit);

    // ── CLEANUP ON MODAL HIDE ──
    videoModalEl.addEventListener('hidden.bs.modal', () => {
        videoPreview.style.display = 'none';
    });
    galleryModalEl.addEventListener('hidden.bs.modal', () => {
        galleryPreviews.innerHTML = '';
        galleryPreviews.style.display = 'none';
    });
    eventModalEl.addEventListener('hidden.bs.modal', () => {
        eventImagePreview.style.display = 'none';
        eventLimitWarning.classList.add('d-none');
        document.querySelectorAll('#eventModal .modal-body input').forEach(el => el.disabled = false);
        document.getElementById('saveEventBtn').disabled = false;
    });

    // ── INIT ──
    const today = new Date().toISOString().split('T')[0];
    videoDateInput.value = today;

    (async function initDashboard() {
        const admin = await requireAuth();
        if (!admin) return;
        await initAdminManagement(admin);
        if (typeof setupContentPermissions === 'function') setupContentPermissions(admin);
        if (admin.role === 'super_admin') {
            document.getElementById('adminStatsRow')?.classList.remove('d-none');
            document.getElementById('adminActivityRow')?.classList.remove('d-none');
        }
        fetchVideos();
        fetchGallery();
        fetchEvents();
        showSection('dashboard');
    })();

