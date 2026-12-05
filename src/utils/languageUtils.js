/**
 * Combine and deduplicate a student's course-allowed languages and extra languages.
 * @param {Array} allowedLanguageIds
 * @param {Array} extraLanguageIds
 * @returns {Array}
 */
export const mergeStudentLanguages = (allowedLanguageIds = [], extraLanguageIds = []) => {
    const langMap = new Map();
    [...(allowedLanguageIds || []), ...(extraLanguageIds || [])].forEach((lang) => {
        if (!lang) return;
        const id = String(lang._id || lang);
        if (!langMap.has(id)) {
            langMap.set(id, typeof lang === 'object' ? lang : { _id: id, name: 'Language' });
        }
    });
    return Array.from(langMap.values());
};
