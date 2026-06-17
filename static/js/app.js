// BigQuery Release Notes Explorer App Logic

document.addEventListener('DOMContentLoaded', () => {
    // State variables
    let allNotes = [];
    let filteredNotes = [];
    let selectedNote = null;
    let activeFilter = 'all';
    let searchQuery = '';
    let sortOrder = 'newest';

    // DOM Elements
    const themeToggleBtn = document.getElementById('theme-toggle');
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search');
    const filterContainer = document.getElementById('filter-container');
    const sortSelect = document.getElementById('sort-select');
    
    // States
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const emptyState = document.getElementById('empty-state');
    const retryBtn = document.getElementById('retry-btn');
    const resetFiltersBtn = document.getElementById('reset-filters-btn');
    const notesGrid = document.getElementById('notes-grid');

    // Stats Elements
    const statTotal = document.getElementById('stat-total');
    const statFeatures = document.getElementById('stat-features');
    const statAnnouncements = document.getElementById('stat-announcements');
    const statIssues = document.getElementById('stat-issues');

    // Selection Bar Elements
    const selectionBar = document.getElementById('selection-bar');
    const selectedCountText = document.getElementById('selected-count-text');
    const selectedPreviewText = document.getElementById('selected-preview-text');
    const tweetSelectedBtn = document.getElementById('tweet-selected-btn');
    const copySelectedBtn = document.getElementById('copy-selected-btn');
    const deselectBtn = document.getElementById('deselect-btn');

    // 1. Initialize Theme Selection
    const initTheme = () => {
        const cachedTheme = localStorage.getItem('theme') || 'dark';
        document.documentElement.setAttribute('data-theme', cachedTheme);
    };

    themeToggleBtn.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    });

    // 2. Fetch Release Notes Data
    const fetchReleaseNotes = async (forceRefresh = false) => {
        showState('loading');
        if (forceRefresh) {
            refreshIcon.classList.add('icon-spin');
            refreshBtn.disabled = true;
        }

        try {
            const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }

            const data = await response.json();
            
            if (data.status === 'error') {
                throw new Error(data.message);
            }

            allNotes = data.items || [];
            
            // Clear active selection on refresh
            clearSelection();
            
            // Calculate and display statistics
            calculateStats();
            
            // Run initial filter and render
            applyFiltersAndRender();
            
        } catch (err) {
            console.error('Error fetching release notes:', err);
            errorMessage.textContent = err.message || 'Failed to connect to backend server.';
            showState('error');
        } finally {
            if (forceRefresh) {
                refreshIcon.classList.remove('icon-spin');
                refreshBtn.disabled = false;
            }
        }
    };

    // 3. UI State Management
    const showState = (state) => {
        loadingState.style.display = state === 'loading' ? 'flex' : 'none';
        errorState.style.display = state === 'error' ? 'flex' : 'none';
        emptyState.style.display = state === 'empty' ? 'flex' : 'none';
        notesGrid.style.display = state === 'grid' ? 'flex' : 'none';
    };

    // 4. Calculate Stats from Note Types
    const calculateStats = () => {
        const total = allNotes.length;
        const features = allNotes.filter(n => n.type.toLowerCase().includes('feature')).length;
        const announcements = allNotes.filter(n => n.type.toLowerCase().includes('announcement')).length;
        const issues = allNotes.filter(n => n.type.toLowerCase().includes('issue') || n.type.toLowerCase().includes('fix')).length;

        statTotal.textContent = total;
        statFeatures.textContent = features;
        statAnnouncements.textContent = announcements;
        statIssues.textContent = issues;
    };

    // 5. Apply Filter, Search and Sort
    const applyFiltersAndRender = () => {
        // Apply filter pill
        if (activeFilter === 'all') {
            filteredNotes = [...allNotes];
        } else {
            filteredNotes = allNotes.filter(note => {
                const type = note.type.toLowerCase();
                if (activeFilter === 'feature') return type.includes('feature');
                if (activeFilter === 'announcement') return type.includes('announcement');
                if (activeFilter === 'issue') return type.includes('issue') || type.includes('fix');
                if (activeFilter === 'deprecation') return type.includes('deprecat');
                return false;
            });
        }

        // Apply Search Query
        if (searchQuery.trim() !== '') {
            const query = searchQuery.toLowerCase().trim();
            filteredNotes = filteredNotes.filter(note => {
                return (
                    note.type.toLowerCase().includes(query) ||
                    note.date_str.toLowerCase().includes(query) ||
                    note.content.toLowerCase().includes(query)
                );
            });
        }

        // Apply Sorting
        filteredNotes.sort((a, b) => {
            const dateA = new Date(a.updated || a.date_str);
            const dateB = new Date(b.updated || b.date_str);
            return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
        });

        // Render notes
        renderNotesGrid();
    };

    // 6. Render the Notes Grid
    const renderNotesGrid = () => {
        if (filteredNotes.length === 0) {
            showState('empty');
            return;
        }

        notesGrid.innerHTML = '';
        
        filteredNotes.forEach((note, index) => {
            const card = document.createElement('div');
            card.className = 'note-card';
            card.setAttribute('id', `note-${index}`);
            
            // Check if this card is currently selected
            const isSelected = selectedNote && 
                               selectedNote.date_str === note.date_str && 
                               selectedNote.type === note.type && 
                               selectedNote.content === note.content;
                               
            if (isSelected) {
                card.classList.add('selected');
            }

            // Determine tag styling attribute based on type
            let displayType = 'general';
            const typeLower = note.type.toLowerCase();
            if (typeLower.includes('feature')) displayType = 'feature';
            else if (typeLower.includes('announcement')) displayType = 'announcement';
            else if (typeLower.includes('issue') || typeLower.includes('fix')) displayType = 'issue';
            else if (typeLower.includes('deprecat')) displayType = 'deprecation';

            card.innerHTML = `
                <div class="card-header">
                    <div class="card-metadata">
                        <span class="tag" data-type="${displayType}">${note.type}</span>
                        <div class="card-date">
                            <i data-lucide="calendar"></i>
                            <span>${note.date_str}</span>
                        </div>
                    </div>
                    <div class="card-selection">
                        <div class="custom-checkbox" aria-label="Select update"></div>
                    </div>
                </div>
                <div class="card-body">
                    ${note.content}
                </div>
                <div class="card-actions">
                    <button class="btn-card-action tweet-action" title="Tweet this specific update">
                        <i data-lucide="twitter"></i> Tweet
                    </button>
                    <button class="btn-card-action copy-action" title="Copy text to clipboard">
                        <i data-lucide="copy"></i> Copy
                    </button>
                </div>
            `;

            // Event Listeners for actions inside card
            const tweetBtn = card.querySelector('.tweet-action');
            const copyBtn = card.querySelector('.copy-action');
            
            tweetBtn.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent card selection
                tweetUpdate(note);
            });

            copyBtn.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent card selection
                copyUpdateToClipboard(note, copyBtn);
            });

            // Card click behavior (Toggles selection)
            card.addEventListener('click', (e) => {
                // Ensure clicking links inside the card body does not select the card
                if (e.target.tagName === 'A' || e.target.closest('a')) {
                    return;
                }
                toggleCardSelection(note, card);
            });

            notesGrid.appendChild(card);
        });

        // Trigger Lucide to render icons dynamically
        lucide.createIcons();
        showState('grid');
    };

    // 7. Toggle Selection of Card
    const toggleCardSelection = (note, cardElement) => {
        const isSelected = selectedNote && 
                           selectedNote.date_str === note.date_str && 
                           selectedNote.type === note.type && 
                           selectedNote.content === note.content;

        // Deselect all cards visually
        document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));

        if (isSelected) {
            // Deselecting current card
            selectedNote = null;
            hideSelectionBar();
        } else {
            // Selecting new card
            selectedNote = note;
            cardElement.classList.add('selected');
            showSelectionBar(note);
        }
    };

    const clearSelection = () => {
        selectedNote = null;
        document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
        hideSelectionBar();
    };

    const showSelectionBar = (note) => {
        const cleanText = stripHtml(note.content).trim();
        const snippet = cleanText.length > 55 ? cleanText.substring(0, 52) + '...' : cleanText;
        
        selectedCountText.textContent = `1 Update Selected (${note.type})`;
        selectedPreviewText.textContent = `"${snippet}"`;
        selectionBar.classList.add('active');
    };

    const hideSelectionBar = () => {
        selectionBar.classList.remove('active');
    };

    // 8. Copy to Clipboard Functionality
    const copyUpdateToClipboard = async (note, buttonEl) => {
        const cleanText = stripHtml(note.content).trim();
        const copyText = `Google BigQuery Update - ${note.type} (${note.date_str}):\n${cleanText}\n\nRead more: ${note.link}`;
        
        try {
            await navigator.clipboard.writeText(copyText);
            
            // Temporary button visual feedback
            const originalHtml = buttonEl.innerHTML;
            buttonEl.innerHTML = `<i data-lucide="check" style="color: #10b981"></i> <span style="color: #10b981">Copied!</span>`;
            lucide.createIcons();
            
            setTimeout(() => {
                buttonEl.innerHTML = originalHtml;
                lucide.createIcons();
            }, 2000);
            
        } catch (err) {
            console.error('Failed to copy text: ', err);
            alert('Failed to copy to clipboard.');
        }
    };

    // 9. Tweet Intent Generation
    const tweetUpdate = (note) => {
        const cleanText = stripHtml(note.content).trim();
        
        // Twitter limit is 280 characters.
        // A URL counts as 23 characters.
        // Let's format the tweet:
        // BigQuery [Type] ([Date]): [TextSnippet]...
        // Link
        
        const header = `BigQuery ${note.type} (${note.date_str}): `;
        const footer = `\n\nSource: `;
        const link = note.link;
        
        // Space allocation check
        const urlChars = 23; // Twitter counts standard t.co links as 23 characters
        const availableTextChars = 280 - header.length - footer.length - urlChars - 4; // reserve space for ellipsis
        
        let snippet = cleanText;
        if (cleanText.length > availableTextChars) {
            snippet = cleanText.substring(0, availableTextChars) + '...';
        }
        
        const tweetText = `${header}${snippet}${footer}${link}`;
        const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
        
        // Open Twitter Web Intent in a new popup window centered
        const width = 550, height = 420;
        const left = (window.innerWidth - width) / 2 + window.screenX;
        const top = (window.innerHeight - height) / 2 + window.screenY;
        
        window.open(
            tweetUrl, 
            'TwitterShare', 
            `width=${width},height=${height},top=${top},left=${left},toolbar=0,status=0,resizable=yes`
        );
    };

    // Helper: Strip HTML tags
    const stripHtml = (html) => {
        const tmp = document.createElement('DIV');
        tmp.innerHTML = html;
        return tmp.textContent || tmp.innerText || '';
    };

    // 10. Event Listeners for Filters, Search & Sort
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        clearSearchBtn.style.display = searchQuery.trim() !== '' ? 'flex' : 'none';
        applyFiltersAndRender();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFiltersAndRender();
        searchInput.focus();
    });

    filterContainer.addEventListener('click', (e) => {
        const clickedPill = e.target.closest('.pill');
        if (!clickedPill) return;

        // Update active filter representation
        filterContainer.querySelectorAll('.pill').forEach(pill => pill.classList.remove('active'));
        clickedPill.classList.add('active');

        activeFilter = clickedPill.getAttribute('data-filter');
        applyFiltersAndRender();
    });

    sortSelect.addEventListener('change', (e) => {
        sortOrder = e.target.value;
        applyFiltersAndRender();
    });

    // 11. Refresh & Reset Actions
    refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    retryBtn.addEventListener('click', () => {
        fetchReleaseNotes(false);
    });

    resetFiltersBtn.addEventListener('click', () => {
        // Reset inputs
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        
        // Reset pills
        filterContainer.querySelectorAll('.pill').forEach(pill => pill.classList.remove('active'));
        filterContainer.querySelector('[data-filter="all"]').classList.add('active');
        activeFilter = 'all';
        
        // Reset sort
        sortSelect.value = 'newest';
        sortOrder = 'newest';

        applyFiltersAndRender();
    });

    // Selection Bar specific actions
    tweetSelectedBtn.addEventListener('click', () => {
        if (selectedNote) {
            tweetUpdate(selectedNote);
        }
    });

    copySelectedBtn.addEventListener('click', () => {
        if (selectedNote) {
            copyUpdateToClipboard(selectedNote, copySelectedBtn);
        }
    });

    deselectBtn.addEventListener('click', () => {
        clearSelection();
    });

    // App Startup Execution
    initTheme();
    fetchReleaseNotes(false);
});
