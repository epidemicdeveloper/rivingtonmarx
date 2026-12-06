(function (apiFetch) {
    "use strict";

    apiFetch.use(function (options, next) {
        const path = options.path || options.url || "";
        if (options.method !== "POST" || !options.data ||
            !/\/wp\/v2\/pages\/\d+\/autosaves\/?(?:[?&#]|$)/.test(path)) {
            return next(options);
        }

        const values = {};
        const inputs = document.querySelectorAll(".acf-field [name^='acf[field_rivington_']");
        for (const input of inputs) {
            const match = /^acf\[(field_rivington_[a-f0-9]{64})\]$/.exec(input.name);
            if (!match || input.disabled || (input.type === "checkbox" && !input.checked)) {
                continue;
            }
            const richText = input.tagName === "TEXTAREA" && window.tinymce?.get(input.id);
            values[match[1]] = richText && !richText.isHidden() ? richText.getContent() : input.value;
        }
        return next({ ...options, data: { ...options.data, rivingtonPreviewFields: values } });
    });
})(window.wp.apiFetch);
