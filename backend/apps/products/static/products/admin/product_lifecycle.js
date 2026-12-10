document.addEventListener("DOMContentLoaded", () => {
    const activeCheckbox = document.querySelector(
        'input[name="is_active"]'
    );

    const archivedCheckbox = document.querySelector(
        'input[name="is_archived"]'
    );

    if (!activeCheckbox || !archivedCheckbox) {
        return;
    }

    activeCheckbox.addEventListener("change", () => {
        if (activeCheckbox.checked) {
            archivedCheckbox.checked = false;
        }
    });

    archivedCheckbox.addEventListener("change", () => {
        if (archivedCheckbox.checked) {
            activeCheckbox.checked = false;
        }
    });
});