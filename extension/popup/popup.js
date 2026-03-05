/**
 * SGraph Key Vault -- Popup UI Logic
 * Handles lock/unlock state, vault list display, and traffic light.
 */

const lockedView   = document.getElementById('locked-view')
const unlockedView = document.getElementById('unlocked-view')
const noBundleMsg  = document.getElementById('no-bundle-msg')
const unlockMsg    = document.getElementById('unlock-msg')
const errorMsg     = document.getElementById('error-msg')
const statusDot    = document.getElementById('status-indicator')
const roomList     = document.getElementById('room-list')
const emptyRooms   = document.getElementById('empty-rooms')
const trafficLight = document.getElementById('traffic-light')

// Send a message to the service worker and get a response
function sendToBackground(message) {
    return new Promise((resolve) => {
        chrome.runtime.sendMessage(message, resolve)
    })
}

// Show error message
function showError(text) {
    errorMsg.textContent = text
    errorMsg.style.display = 'block'
    setTimeout(() => { errorMsg.style.display = 'none' }, 5000)
}

// Update the UI based on the current state
async function updateUI() {
    try {
        const status = await sendToBackground({ type: 'healthCheck' })

        if (status?.unlocked) {
            lockedView.style.display   = 'none'
            unlockedView.style.display = 'block'
            statusDot.className        = 'status-dot green'

            // Load room list
            const rooms = await sendToBackground({ type: 'listRooms' })
            renderRooms(rooms?.rooms || [])
        } else {
            lockedView.style.display   = 'block'
            unlockedView.style.display = 'none'
            statusDot.className        = 'status-dot'

            // Check if bundle exists
            const exists = await sendToBackground({ type: 'bundleExists' })
            if (exists?.exists) {
                noBundleMsg.style.display = 'none'
                unlockMsg.style.display   = 'block'
            } else {
                noBundleMsg.style.display = 'block'
                unlockMsg.style.display   = 'none'
            }
        }
    } catch (err) {
        showError('Failed to communicate with extension')
    }
}

// Render the room list
function renderRooms(rooms) {
    roomList.innerHTML = ''
    if (rooms.length === 0) {
        emptyRooms.style.display = 'block'
        return
    }
    emptyRooms.style.display = 'none'
    for (const room of rooms) {
        const li = document.createElement('li')
        const nameSpan = document.createElement('span')
        nameSpan.className = 'room-name'
        nameSpan.textContent = room.name || room.roomId
        const timeSpan = document.createElement('span')
        timeSpan.className = 'room-time'
        timeSpan.textContent = room.lastUsedAt ? new Date(room.lastUsedAt).toLocaleDateString() : ''
        li.appendChild(nameSpan)
        li.appendChild(timeSpan)
        roomList.appendChild(li)
    }
}

// Create bundle button
document.getElementById('create-btn').addEventListener('click', async () => {
    const pass    = document.getElementById('create-passphrase').value
    const confirm = document.getElementById('create-passphrase-confirm').value

    if (!pass) return showError('Please enter a passphrase')
    if (pass !== confirm) return showError('Passphrases do not match')
    if (pass.length < 8) return showError('Passphrase must be at least 8 characters')

    const result = await sendToBackground({ type: 'createBundle', passphrase: pass })
    if (result?.error) {
        showError(result.error)
    } else {
        document.getElementById('create-passphrase').value = ''
        document.getElementById('create-passphrase-confirm').value = ''
        updateUI()
    }
})

// Unlock button
document.getElementById('unlock-btn').addEventListener('click', async () => {
    const pass = document.getElementById('unlock-passphrase').value
    if (!pass) return showError('Please enter your passphrase')

    const result = await sendToBackground({ type: 'unlockBundle', passphrase: pass })
    if (result?.error) {
        showError(result.error)
    } else {
        document.getElementById('unlock-passphrase').value = ''
        updateUI()
    }
})

// Lock button
document.getElementById('lock-btn').addEventListener('click', async () => {
    await sendToBackground({ type: 'lockBundle' })
    updateUI()
})

// Initialize
updateUI()
