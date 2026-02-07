/**
 * Sync Service for Attendance System
 * Connects LocalStorage to Google Sheets
 * Strictly for: Attendance, Achievements (Student & Teacher), and Dashboard
 */

const SYNC_URL = "ISI_URL_WEB_APP_ANDA_DI_SINI"; // Paste Web App URL here

const SyncService = {
    // Keys that should be synced globally
    syncedKeys: [
        'student_data_2026',        // Dashboard Data
        'student_pencapaian_2026',  // Pencapaian Murid
        'guru_records_2026',        // Pencapaian Guru
        'rekod_hantaran_data',      // Attendance Week Counter Sync
        'laporan_draft_2026'        // One Page Report Draft
    ],

    // Attendance keys start with 'att_', Org Chart start with 'org_chart_'
    isSyncedKey: (key) =>
        SyncService.syncedKeys.includes(key) ||
        key.startsWith('att_') ||
        key.startsWith('org_chart_'),

    async push(key, explicitValue = undefined) {
        if (!SyncService.isSyncedKey(key)) return;
        if (!SYNC_URL || SYNC_URL === "ISI_URL_WEB_APP_ANDA_DI_SINI") return;

        // If explicitValue is provided, use it (even if null). 
        // Otherwise get from localStorage.
        const value = explicitValue !== undefined ? explicitValue : localStorage.getItem(key);

        try {
            await fetch(SYNC_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: key,
                    value: value !== null && typeof value === 'string' ? JSON.parse(value) : value
                })
            });
            console.log(`Cloud Sync: Pushed ${key} ${value === null ? '(DELETED)' : ''}`);
        } catch (err) {
            console.error(`Sync Error (Push):`, err);
        }
    },

    /**
     * Delete a key from Cloud
     */
    async remove(key) {
        await SyncService.push(key, null);
    },

    /**
     * Pull all data from Cloud and merge into LocalStorage
     */
    async pull() {
        if (!SYNC_URL || SYNC_URL === "ISI_URL_WEB_APP_ANDA_DI_SINI") return;

        try {
            const resp = await fetch(SYNC_URL);
            const cloudData = await resp.json();

            for (const key in cloudData) {
                // Only pull keys that are in the synced list
                if (SyncService.isSyncedKey(key)) {
                    const localValue = localStorage.getItem(key);
                    const cloudValue = JSON.stringify(cloudData[key]);

                    if (localValue !== cloudValue) {
                        localStorage.setItem(key, cloudValue);
                        console.log(`Cloud Sync: Updated local ${key}`);
                    }
                }
            }
            return true;
        } catch (err) {
            console.error(`Sync Error (Pull):`, err);
            return false;
        }
    },

    /**
     * Start periodic auto-sync
     * @param {Function} onUpdate Callback function when data changes
     * @param {number} intervalMs Sync interval in milliseconds (default 30s)
     */
    startAutoSync(onUpdate, intervalMs = 30000) {
        // Initial pull
        SyncService.pull().then(changed => {
            if (changed && onUpdate) onUpdate();
        });

        // Periodic pull
        setInterval(async () => {
            const changed = await SyncService.pull();
            if (changed && onUpdate) {
                console.log("Cloud Sync: Data changed, triggering UI refresh");
                onUpdate();
            }
        }, intervalMs);
    }
};
