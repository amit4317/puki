document.addEventListener("DOMContentLoaded", () => {
    const app = document.querySelector(".app");
    const chatMessages = document.getElementById("chat-messages");
    const messageInput = document.getElementById("message-input");
    const sendButton = document.getElementById("send-button");
    const newChatBtn = document.getElementById("new-chat");
    const toggleSidebarBtn = document.getElementById("toggle-sidebar");
    const emptyState = document.getElementById("empty-state");
    const yearEl = document.getElementById("year");

    let isResponding = false;

    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function hideEmptyState() {
        if (emptyState) emptyState.style.display = "none";
    }
    function showEmptyState() {
        if (emptyState) emptyState.style.display = "";
    }

    function setResponding(value) {
        isResponding = value;
        if (app) app.classList.toggle("is-responding", value);
    }

    // Remove a message, cancelling any in-flight typing timers first so we
    // don't leak intervals that keep writing to a detached DOM node.
    function removeMessage(messageDiv) {
        (messageDiv._timers || []).forEach(clearInterval);
        messageDiv._timers = [];
        if (typeof messageDiv._onRemove === "function") {
            messageDiv._onRemove();
        }
        messageDiv.remove();
        // If the conversation is now empty, bring the welcome screen back.
        if (!chatMessages.querySelector(".message")) {
            showEmptyState();
        }
    }

    // Build a message element using textContent only (never innerHTML with
    // user data) so untrusted input can't inject markup.
    function createMessage(label, messageClass, avatarText, avatarClass) {
        const messageDiv = document.createElement("div");
        messageDiv.className = "message " + messageClass;
        messageDiv._timers = [];

        const avatar = document.createElement("div");
        avatar.className = "avatar " + avatarClass;
        avatar.textContent = avatarText;
        messageDiv.appendChild(avatar);

        const bubble = document.createElement("div");
        bubble.className = "bubble";

        const meta = document.createElement("div");
        meta.className = "meta";
        meta.textContent = label;
        bubble.appendChild(meta);

        const contentSpan = document.createElement("span");
        contentSpan.className = "content";
        bubble.appendChild(contentSpan);

        messageDiv.appendChild(bubble);

        if (messageClass === "user-message") {
            const deleteButton = document.createElement("span");
            deleteButton.className = "delete-button";
            deleteButton.textContent = "Delete";
            deleteButton.setAttribute("role", "button");
            deleteButton.setAttribute("tabindex", "0");
            deleteButton.addEventListener("click", () => removeMessage(messageDiv));
            deleteButton.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    removeMessage(messageDiv);
                }
            });
            bubble.appendChild(deleteButton);
        }

        hideEmptyState();
        chatMessages.appendChild(messageDiv);
        scrollToBottom();
        return { messageDiv, contentSpan, bubble };
    }

    // Type `text` into `element` one character at a time, scrolling as it
    // grows. Returns the interval id so it can be cancelled if the message
    // is deleted mid-stream.
    function typeText(element, text, intervalMs, onComplete) {
        let i = 0;
        const timer = setInterval(() => {
            if (i < text.length) {
                element.textContent += text.charAt(i);
                i++;
                scrollToBottom();
            } else {
                clearInterval(timer);
                if (typeof onComplete === "function") {
                    onComplete();
                }
            }
        }, intervalMs);
        return timer;
    }

    function resetLock() {
        setResponding(false);
        sendButton.disabled = !messageInput.value.trim();
        messageInput.focus();
    }

    // Handle sending a message and simulating PukiGPT's reply.
    function sendMessage(text) {
        const message = (text != null ? String(text) : messageInput.value).trim();
        if (!message || isResponding) {
            return;
        }

        messageInput.value = "";
        autoResize();
        updateSendState();
        setResponding(true);
        sendButton.disabled = true;

        const { messageDiv: userDiv, contentSpan: userContent } =
            createMessage("You", "user-message", "U", "avatar-user");

        // If the user deletes their own message before the reply is generated,
        // cancel the pending reply and release the input lock.
        userDiv._onRemove = () => {
            if (userDiv._pendingTimeout) {
                clearTimeout(userDiv._pendingTimeout);
            }
            resetLock();
        };

        userDiv._timers.push(typeText(userContent, message, 35, () => {
            userDiv._pendingTimeout = setTimeout(() => {
                const { messageDiv: aiDiv, contentSpan: aiContent, bubble } =
                    createMessage("PukiGPT", "ai-message", "P", "avatar-ai");
                aiDiv._onRemove = resetLock;

                // Blinking caret shown while the reply streams in.
                const caret = document.createElement("span");
                caret.className = "caret";
                bubble.appendChild(caret);

                // Simulate between 5 and 10 "Puki" responses.
                const numResponses = Math.floor(Math.random() * 6) + 5; // 5..10
                const response = Array(numResponses).fill("Puki").join(" ");

                // Typing speed eases slightly with response length.
                const intervalMs = Math.max(
                    18,
                    90 - Math.min(70, Math.floor(response.length / 5))
                );

                aiDiv._timers.push(typeText(aiContent, response, intervalMs, () => {
                    caret.remove();
                    resetLock();
                }));
            }, 700); // Slight delay before the reply appears (more natural feel)
        }));
    }

    function updateSendState() {
        sendButton.disabled = isResponding || !messageInput.value.trim();
    }

    function autoResize() {
        messageInput.style.height = "auto";
        messageInput.style.height = Math.min(messageInput.scrollHeight, 200) + "px";
    }

    sendButton.addEventListener("click", () => sendMessage());

    messageInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    });
    messageInput.addEventListener("input", () => {
        autoResize();
        updateSendState();
    });

    if (newChatBtn) {
        newChatBtn.addEventListener("click", () => {
            chatMessages.querySelectorAll(".message").forEach((m) => m.remove());
            showEmptyState();
            messageInput.value = "";
            autoResize();
            updateSendState();
            messageInput.focus();
        });
    }

    // Suggestion chips in the welcome screen prefill and send a prompt.
    chatMessages.querySelectorAll(".chip").forEach((chip) => {
        chip.addEventListener("click", () => sendMessage(chip.textContent.trim()));
    });

    if (toggleSidebarBtn && app) {
        toggleSidebarBtn.addEventListener("click", () => {
            if (window.matchMedia("(max-width: 760px)").matches) {
                app.classList.toggle("sidebar-open");
            } else {
                app.classList.toggle("sidebar-collapsed");
            }
        });
    }

    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }

    updateSendState();
});
