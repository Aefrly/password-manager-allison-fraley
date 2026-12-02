//FRONTEND LAYER
//selecting page elements from HTML 
const addWebsiteButton = document.getElementById("show-add-website-form");
const addWebsiteForm = document.getElementById("add-website-form");
const websiteNameInput = document.getElementById("website-name");
const websiteUrlInput = document.getElementById("website-url");
const websiteLinks = document.getElementById("website-links");
const websiteFormStatus = document.getElementById("website-form-status");
const browserOptions = document.getElementById("browser-options");
const browserChoiceStatus = document.getElementById("browser-choice-status");
const credentialPrompts = document.getElementById("credential-prompts");
const savedCredentials = document.getElementById("saved-credentials");
const credentialListStatus = document.getElementById("credential-list-status");

browserOptions.addEventListener("click", (event) => {
    const selectedButton = event.target.closest("button[data-browser]");
    if (!selectedButton) {
        return;
    }

    browserOptions.querySelectorAll("button[data-browser]").forEach((button) => {
        const isSelected = button === selectedButton;
        button.setAttribute("aria-pressed", String(isSelected));
        button.classList.toggle("btn-light", isSelected);
        button.classList.toggle("text-dark", isSelected);
        button.classList.toggle("btn-outline-light", !isSelected);
        button.classList.toggle("text-white", !isSelected);
    });

    browserChoiceStatus.textContent =
        `${selectedButton.dataset.browser} selected. Links still open in your current browser.`;
});

//display website link on the page
function renderWebsiteLink(website) {
    const websiteLink = document.createElement("a");
    websiteLink.className = "btn btn-primary m-1";
    websiteLink.href = website.url;
    websiteLink.target = "_blank";
    websiteLink.rel = "noopener noreferrer";
    websiteLink.textContent = `Open ${website.name}`;
    websiteLinks.append(websiteLink);
}

//display credential card on the page
function renderCredentialCard(credential, websiteName) {
    if (
        !credential ||
        (credential.id === undefined || credential.id === null) ||
        typeof credential.username !== "string" ||
        typeof credential.password !== "string" ||
        typeof websiteName !== "string"
    ) {
        throw new Error("Credential data is incomplete");
    }

    const card = document.createElement("article");
    card.className = "credential-card card text-dark";

    const body = document.createElement("div");
    body.className = "card-body";

    const heading = document.createElement("h3");
    heading.className = "card-title h5";
    heading.textContent = websiteName;

    const username = document.createElement("p");
    username.className = "card-text";
    username.textContent = `Username/email: ${credential.username}`;

    const passwordLabel = document.createElement("label");
    passwordLabel.className = "form-label";
    passwordLabel.textContent = "Password";

    const passwordInput = document.createElement("input");
    passwordInput.className = "form-control";
    passwordInput.type = "password";
    passwordInput.value = credential.password;
    passwordInput.readOnly = true;
    passwordLabel.append(passwordInput);

    const status = document.createElement("p");
    status.className = "mb-2";
    status.setAttribute("role", "status");
    if (!credential.password) {
        status.textContent = "Password needs to be re-entered.";
    }

    const actions = document.createElement("div");
    actions.className = "d-flex flex-wrap gap-2 mt-2";

    const showPasswordButton = document.createElement("button");
    showPasswordButton.className = "btn btn-outline-secondary btn-sm";
    showPasswordButton.type = "button";
    showPasswordButton.textContent = "Show password";
    showPasswordButton.hidden = !credential.password;
    showPasswordButton.addEventListener("click", () => {
        const shouldShowPassword = passwordInput.type === "password";
        passwordInput.type = shouldShowPassword ? "text" : "password";
        showPasswordButton.textContent = shouldShowPassword ? "Hide password" : "Show password";
    });

    const editPasswordButton = document.createElement("button");
    editPasswordButton.className = "btn btn-outline-primary btn-sm";
    editPasswordButton.type = "button";
    editPasswordButton.textContent = "Edit password";

    const deletePasswordButton = document.createElement("button");
    deletePasswordButton.className = "btn btn-outline-danger btn-sm";
    deletePasswordButton.type = "button";
    deletePasswordButton.textContent = "Delete password";

    const editForm = document.createElement("form");
    editForm.className = "mt-3";
    editForm.hidden = Boolean(credential.password);

    const editPasswordLabel = document.createElement("label");
    editPasswordLabel.className = "form-label";
    editPasswordLabel.textContent = "New password";

    const editPasswordInput = document.createElement("input");
    editPasswordInput.className = "form-control";
    editPasswordInput.type = "password";
    editPasswordInput.autocomplete = "new-password";
    editPasswordInput.required = true;
    editPasswordLabel.append(editPasswordInput);

    const savePasswordButton = document.createElement("button");
    savePasswordButton.className = "btn btn-success btn-sm mt-2 me-2";
    savePasswordButton.type = "submit";
    savePasswordButton.textContent = credential.password ? "Save changes" : "Save password";

    const cancelEditButton = document.createElement("button");
    cancelEditButton.className = "btn btn-outline-secondary btn-sm mt-2";
    cancelEditButton.type = "button";
    cancelEditButton.textContent = "Cancel";
    cancelEditButton.addEventListener("click", () => {
        editPasswordInput.value = "";
        editForm.hidden = true;
        status.textContent = credential.password ? "" : "Password needs to be re-entered.";
    });

    editForm.append(editPasswordLabel, savePasswordButton, cancelEditButton);
    editForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!editForm.reportValidity()) {
            return;
        }

        savePasswordButton.disabled = true;
        editPasswordButton.disabled = true;
        deletePasswordButton.disabled = true;
        try {
            const updated = await apiService.updateCredential({
                id: credential.id,
                username: credential.username,
                password: editPasswordInput.value
            });
            credential.password = updated.password;
            passwordInput.value = updated.password;
            passwordInput.type = "password";
            showPasswordButton.hidden = false;
            showPasswordButton.textContent = "Show password";
            savePasswordButton.textContent = "Save changes";
            editPasswordInput.value = "";
            editForm.hidden = true;
            status.textContent = "Password saved.";
        } catch (error) {
            status.textContent = `Unable to save password: ${error.message}`;
        } finally {
            savePasswordButton.disabled = false;
            editPasswordButton.disabled = false;
            deletePasswordButton.disabled = false;
        }
    });

    editPasswordButton.addEventListener("click", () => {
        editPasswordInput.value = "";
        editForm.hidden = false;
        editPasswordInput.focus();
    });

    deletePasswordButton.addEventListener("click", async () => {
        if (!window.confirm(`Delete the saved username and password for ${websiteName}?`)) {
            return;
        }

        editPasswordButton.disabled = true;
        deletePasswordButton.disabled = true;
        try {
            await apiService.deleteCredential(credential.id);
            card.remove();
            credentialListStatus.textContent = `Saved information for ${websiteName} was deleted.`;
        } catch (error) {
            status.textContent = `Unable to delete password: ${error.message}`;
            editPasswordButton.disabled = false;
            deletePasswordButton.disabled = false;
        }
    });

    actions.append(showPasswordButton, editPasswordButton, deletePasswordButton);

    card.append(body);
    body.append(heading, username, passwordLabel, status, actions, editForm);
    savedCredentials.append(card);
}

//display credential prompt on the page
function renderCredentialPrompt(website) {
    const prompt = document.createElement("article");
    prompt.className = "credential-prompt card text-dark";

    const body = document.createElement("div");
    body.className = "card-body";

    const heading = document.createElement("h3");
    heading.className = "card-title h5";
    heading.textContent = `For "${website.name}", fill in this information`;

    const form = document.createElement("form");
    form.className = "credential-form";

    const usernameLabel = document.createElement("label");
    usernameLabel.className = "form-label";
    usernameLabel.textContent = "Username/email";

    const usernameInput = document.createElement("input");
    usernameInput.className = "form-control mb-3";
    usernameInput.type = "text";
    usernameInput.autocomplete = "username";
    usernameInput.required = true;
    usernameLabel.append(usernameInput);

    const passwordLabel = document.createElement("label");
    passwordLabel.className = "form-label";
    passwordLabel.textContent = "Password";

    const passwordInput = document.createElement("input");
    passwordInput.className = "form-control";
    passwordInput.type = "password";
    passwordInput.autocomplete = "current-password";
    passwordInput.required = true;
    passwordLabel.append(passwordInput);

    const saveButton = document.createElement("button");
    saveButton.className = "btn btn-success mt-3";
    saveButton.type = "submit";
    saveButton.textContent = "Save information";

    const status = document.createElement("p");
    status.className = "mt-3 mb-0";
    status.setAttribute("role", "status");

    form.append(usernameLabel, passwordLabel, saveButton, status);
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!form.reportValidity()) {
            return;
        }

        saveButton.disabled = true;
        try {
            const credential = await apiService.createCredential({
                websiteId: website.id,
                username: usernameInput.value,
                password: passwordInput.value
            });
            renderCredentialCard({
                ...credential,
                password: passwordInput.value
            }, website.name);
            prompt.remove();
        } catch (error) {
            status.textContent = `Unable to save information: ${error.message}`;
        } finally {
            saveButton.disabled = false;
        }
    });

    body.append(heading, form);
    prompt.append(body);
    credentialPrompts.append(prompt);
}

//event listener for the add website button
addWebsiteButton.addEventListener("click", () => {
    addWebsiteForm.hidden = !addWebsiteForm.hidden;

    if (!addWebsiteForm.hidden) {
        websiteNameInput.focus();
    }
});

//event listener for the form submission
addWebsiteForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!addWebsiteForm.reportValidity()) {
        return;
    }

    try {
        const website = await apiService.createWebsite({
            name: websiteNameInput.value,
            url: websiteUrlInput.value
        });
        renderWebsiteLink(website);
        renderCredentialPrompt(website);
        websiteFormStatus.textContent = `${website.name} was saved.`;
        addWebsiteForm.reset();
        addWebsiteForm.hidden = true;
    } catch (error) {
        websiteFormStatus.textContent = `Unable to save website: ${error.message}`;
    }
});

// Loads saved websites and credentials from the server and renders them on the page
async function loadSavedInformation() {
    let websites = [];
    try {
        websites = await apiService.fetchWebsites();
        websites.forEach(renderWebsiteLink);
    } catch (error) {
        websiteFormStatus.textContent = `Unable to load websites: ${error.message}`;
    }

    try {
        const credentials = await apiService.fetchCredentials();
        credentials.forEach((credential) => {
            const linkedWebsite = websites.find((website) =>
                String(website.id) === String(credential.websiteId)
            );
            const websiteName = credential.websiteName || (linkedWebsite && linkedWebsite.name);
            if (!websiteName) {
                throw new Error(`Unable to find the website for credential ${credential.id}.`);
            }
            renderCredentialCard(credential, websiteName);
        });
    } catch (error) {
        credentialListStatus.textContent = `Unable to load saved information: ${error.message}`;
    }
}

loadSavedInformation();