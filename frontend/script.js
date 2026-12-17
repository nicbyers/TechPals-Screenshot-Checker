// Screenshot upload elements
const screenshotUpload = document.getElementById("screenshotUpload");
const previewArea = document.getElementById("previewArea");
const imagePreview = document.getElementById("imagePreview");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const deleteImageBtn = document.getElementById("deleteImageBtn");

// Question selection elements
const questionInputs = document.querySelectorAll("input[name='questionType']");
const questionPanel = document.getElementById("questionPanel");
const followUpArea = document.getElementById("followUpArea");
const followUpQuestion = document.getElementById("followUpQuestion");

// Error and button elements
const errorMessage = document.getElementById("errorMessage");
const checkBtn = document.getElementById("checkBtn");
const resetBtn = document.getElementById("resetBtn");

// Result display elements
const resultCard = document.getElementById("resultCard");
const resultContent = document.getElementById("resultContent");

const shortAnswerContent = document.getElementById("shortAnswerContent");
const longAnswerContent = document.getElementById("longAnswerContent");
const linksContent = document.getElementById("linksContent");

// File restrictions
const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
const maxFileSize = 5 * 1024 * 1024;

let selectedFile = null;
let previewUrl = null;


/*
    SCREENSHOT UPLOAD
*/

screenshotUpload.addEventListener("change", function () {
    hideError();
    resultCard.classList.add("hidden");

    const file = screenshotUpload.files[0];

    if (!file) {
        return;
    }

    if (!allowedTypes.includes(file.type)) {
        showError("Please upload a PNG, JPG, JPEG, or WEBP image.");
        resetImage();
        return;
    }

    if (file.size > maxFileSize) {
        showError("This image is too large. Please upload an image under 5 MB.");
        resetImage();
        return;
    }

    selectedFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB`;

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
    }

    previewUrl = URL.createObjectURL(file);
    imagePreview.src = previewUrl;

    previewArea.classList.remove("hidden");
});


/*
    DELETE SCREENSHOT
*/

deleteImageBtn.addEventListener("click", function () {
    resetImage();
    resultCard.classList.add("hidden");
});


/*
    FOLLOW-UP QUESTION STATE
*/

function setFollowUpState(isEnabled) {
    followUpArea.classList.toggle("is-disabled", !isEnabled);
    questionPanel.classList.toggle("has-follow-up", isEnabled);

    followUpQuestion.disabled = !isEnabled;
    followUpQuestion.readOnly = !isEnabled;
    followUpQuestion.tabIndex = isEnabled ? 0 : -1;
    followUpQuestion.setAttribute("aria-disabled", String(!isEnabled));
    followUpQuestion.setAttribute("aria-expanded", String(isEnabled));

    followUpQuestion.placeholder = isEnabled
        ? "Example: I am worried this link may be fake."
        : "Select the 'Something else' button to add details.";

    if (!isEnabled) {
        followUpQuestion.value = "";
    }
}


/*
    QUESTION SELECTION
*/

questionInputs.forEach(function (input) {
    input.addEventListener("change", function () {
        const showFollowUp = input.value === "other" && input.checked;

        setFollowUpState(showFollowUp);
        resultCard.classList.add("hidden");
    });
});

setFollowUpState(false);


/*
    SUBMIT SCREENSHOT TO BACKEND
*/

checkBtn.addEventListener("click", async function () {
    hideError();
    resultCard.classList.add("hidden");

    const selectedQuestion = document.querySelector(
        "input[name='questionType']:checked"
    );

    if (!selectedFile) {
        showError("Please upload a screenshot.");
        return;
    }

    try {
        setLoading(true);

        const base64Image = await fileToBase64(selectedFile);

        const questionType = selectedQuestion
            ? selectedQuestion.value
            : "general";

        const shouldSendFollowUp = questionType === "other";

        const response = await fetch("http://localhost:3001/api/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                imageBase64: base64Image,
                mimeType: selectedFile.type,
                questionType,
                followUpQuestion: shouldSendFollowUp
                    ? followUpQuestion.value.trim()
                    : "",
            }),
        });

        const data = await response.json();

        console.log("Backend response status:", response.status);

        if (!response.ok) {
            throw new Error(data.error || "Something went wrong.");
        }

        // Make sure the backend returned a usable response
        if (typeof data.result !== "string" || !data.result.trim()) {
            throw new Error("The backend returned an empty or invalid result.");
        }

        console.log("Analysis received successfully.");
        console.log("Attempting to display results.");

        showResult(data.result);

        console.log("Results displayed successfully.");

    } catch (error) {
        console.error("Screenshot Checker error:", error);

        showError(
            "Something went wrong while checking the screenshot. Please try again."
        );
    } finally {
        setLoading(false);
    }
});


/*
    RESET FORM
*/

if (resetBtn) {
    resetBtn.addEventListener("click", function () {
        resetImage();

        questionInputs.forEach(function (input) {
            input.checked = false;
        });

        setFollowUpState(false);

        hideError();
        resultCard.classList.add("hidden");

        clearResults();
    });
}


/*
    RESET SCREENSHOT
*/

function resetImage() {
    selectedFile = null;

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }

    screenshotUpload.value = "";
    imagePreview.src = "";
    fileName.textContent = "";
    fileSize.textContent = "";

    previewArea.classList.add("hidden");
}


/*
    CLEAR PREVIOUS RESULTS
*/

function clearResults() {
    // Clear individual result sections without removing their containers.

    if (shortAnswerContent) {
        shortAnswerContent.textContent = "";
    }

    if (longAnswerContent) {
        longAnswerContent.textContent = "";
    }

    if (linksContent) {
        linksContent.textContent = "";
    }

    // Only clear the original result container if it does not
    // contain the redesigned answer sections.

    if (
        resultContent &&
        ![shortAnswerContent, longAnswerContent, linksContent].some(
            element => element && resultContent.contains(element)
        )
    ) {
        resultContent.textContent = "";
    }
}


/*
    ERROR HANDLING
*/

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove("hidden");
}

function hideError() {
    errorMessage.textContent = "";
    errorMessage.classList.add("hidden");
}


/*
    LOADING STATE
*/

function setLoading(isLoading) {
    if (isLoading) {
        checkBtn.disabled = true;
        checkBtn.textContent = "Checking Screenshot...";
    } else {
        checkBtn.disabled = false;
        checkBtn.textContent = "Check Screenshot";
    }
}


/*
    CONVERT SCREENSHOT TO BASE64
*/

function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
        const reader = new FileReader();

        reader.onload = function () {
            const result = reader.result;
            const base64 = result.split(",")[1];

            resolve(base64);
        };

        reader.onerror = function () {
            reject(new Error("Could not read image file."));
        };

        reader.readAsDataURL(file);
    });
}


/*
    SPLIT GEMINI RESPONSE INTO SHORT AND DETAILED ANSWERS

    This function was missing from the previous script.
*/

function splitResult(resultText) {
    if (typeof resultText !== "string" || !resultText.trim()) {
        throw new Error("No readable response was returned.");
    }

    const text = resultText.trim();
    const lines = text.split(/\r?\n/);

    // Identify where the detailed explanation begins.
    // Also supports headings with Markdown formatting.

    const detailedHeading =
        /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?(WHAT I NOTICE|POTENTIAL DANGERS|RECOMMENDED ACTION|INFORMATION NEEDED FOR A STRONGER ANSWER)(?:\*\*)?[ \t]*:/i;

    const detailedStart = lines.findIndex(function (line) {
        return detailedHeading.test(line);
    });

    let shortAnswer;
    let longAnswer;

    if (detailedStart > 0) {
        shortAnswer = lines
            .slice(0, detailedStart)
            .join("\n")
            .trim();

        longAnswer = lines
            .slice(detailedStart)
            .join("\n")
            .trim();
    } else {
        // Fallback if Gemini returns an unexpected response format.
        // Preserve the complete response instead of losing information.

        const paragraphs = text.split(/\n\s*\n/);

        shortAnswer = paragraphs[0].trim();

        longAnswer = paragraphs
            .slice(1)
            .join("\n\n")
            .trim();
    }

    return {
        shortAnswer,
        longAnswer,
    };
}


/*
    DISPLAY SCREENSHOT ANALYSIS
*/

function styleShortAnswer(text) {
    if (!text) {
        return "";
    }

    const source = text.trim();

    // Locate the main answer heading, if present.
    const mainHeading = source.match(
        /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?MAIN ANSWER(?:\*\*)?[ \t]*:(?:\*\*)?/im
    );

    const precedingText = mainHeading
        ? source.slice(0, mainHeading.index).trim()
        : "";

    const answerText = mainHeading
        ? source.slice(mainHeading.index + mainHeading[0].length).trim()
        : source.replace(
            /^(?:#{1,6}[ \t]*)?(?:\*\*)?(?:TLDR|TL;DR|QUICK SUMMARY)(?:\*\*)?\s*:(?:\*\*)?/i,
            ""
        ).trim();

    // Detect the verdict regardless of Markdown bold formatting.
    const verdictMatch = answerText.match(
        /^(?:\*\*)?(highly suspicious|suspicious|unclear|likely legitimate)(?:[.!:]?\*\*[.!:]?|[.!:]|\s*[-–—](?=\s)|(?=\r?\n|$))\s*/i
    );

    // If no explicit verdict exists, display the normal response.
    if (!verdictMatch) {
        return formatResponse(source);
    }

    const verdicts = {
        "highly suspicious": {
            label: "Highly suspicious",
            className: "verdict-danger",
            icon: "⚠︎"
        },
        "suspicious": {
            label: "Suspicious",
            className: "verdict-warning",
            icon: "⚠︎"
        },
        "unclear": {
            label: "Unclear",
            className: "verdict-caution",
            icon: "?"
        },
        "likely legitimate": {
            label: "Likely legitimate",
            className: "verdict-safe",
            icon: "✓"
        }
    };

    const verdict = verdicts[verdictMatch[1].toLowerCase()];

    // Separate the verdict from the remaining explanation.
    const remainingText = answerText
        .slice(verdictMatch[0].length)
        .trim();

    const explanation = [precedingText, remainingText]
        .filter(Boolean)
        .join("\n\n");

    // Create the color-coded verdict and preserve the explanation.
    return `
        <div class="verdict-banner ${verdict.className}">
            <span class="verdict-icon" aria-hidden="true">
                ${verdict.icon}
            </span>

            <span class="verdict-text">
                ${verdict.label}
            </span>
        </div>

        <div class="verdict-explanation">
            ${formatResponse(explanation)}
        </div>
    `;
}

function showResult(resultText) {
    const sections = splitResult(resultText);

    if (shortAnswerContent && longAnswerContent) {
        shortAnswerContent.innerHTML =
            styleShortAnswer(sections.shortAnswer);

        longAnswerContent.innerHTML =
            formatResponse(sections.longAnswer);

        if (linksContent) {
            linksContent.textContent = "";
        }

    } else if (
        resultContent &&
        !shortAnswerContent &&
        !longAnswerContent
    ) {
        resultContent.innerHTML = formatResponse(resultText);

    } else {
        throw new Error(
            "Result display containers were not found. Check the HTML element IDs."
        );
    }

    resultCard.classList.remove("hidden");

    resultCard.scrollIntoView({
        behavior: "smooth",
        block: "start",
    });
}


/*
    FORMAT GEMINI RESPONSE
*/

function formatResponse(text) {
    if (!text) {
        return "";
    }

    // Escape HTML before applying our own formatting.
    // This prevents unexpected HTML from being executed in the browser.

    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")

        // Format response headings, including Markdown-style headings.

        .replace(
            /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?(TLDR|TL;DR|QUICK SUMMARY)(?:\*\*)?[ \t]*:(?:\*\*)?/gim,
            "<h2>Quick Summary</h2>"
        )
        .replace(
            /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?MAIN ANSWER(?:\*\*)?[ \t]*:(?:\*\*)?/gim,
            "<h2>MAIN ANSWER:</h2>"
        )
        .replace(
            /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?WHAT I NOTICE(?:\*\*)?[ \t]*:(?:\*\*)?/gim,
            "<h3>WHAT I NOTICE:</h3>"
        )
        .replace(
            /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?POTENTIAL DANGERS(?:\*\*)?[ \t]*:(?:\*\*)?/gim,
            "<h3>POTENTIAL DANGERS:</h3>"
        )
        .replace(
            /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?RECOMMENDED ACTION(?:\*\*)?[ \t]*:(?:\*\*)?/gim,
            "<h3>RECOMMENDED ACTION:</h3>"
        )
        .replace(
            /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?INFORMATION NEEDED FOR A STRONGER ANSWER(?:\*\*)?[ \t]*:(?:\*\*)?/gim,
            "<h3>INFORMATION NEEDED FOR A STRONGER ANSWER:</h3>"
        )

        // Format Markdown bold text
        .replace(/\*\*([^\n]+?)\*\*/g, "<strong>$1</strong>")

        // Format Markdown italic text
        .replace(/\*([^*\n]+?)\*/g, "<em>$1</em>")

        // Format inline code, such as email addresses and website names
        .replace(/`([^`\n]+)`/g, "<code>$1</code>")

        // Format bullet points
        .replace(/^[ \t]*[-*][ \t]+/gm, "• ")

        // Preserve line breaks
        .replace(/\r?\n/g, "<br>");
}