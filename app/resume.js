export const resumeTypes = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const maxResumeBytes = 3 * 1024 * 1024;

export function resumeType(filename) {
  const extension = /\.(pdf|docx)$/i.exec(filename)?.[1];
  return extension ? resumeTypes[extension.toLowerCase()] : undefined;
}

export function resumeError(file) {
  if (!(file instanceof Blob) || typeof file.name !== 'string' || !resumeType(file.name)) {
    return 'Choose a PDF or DOCX résumé.';
  }
  if (!file.size || file.size > maxResumeBytes) {
    return 'Choose a résumé file up to 3 MB.';
  }
}
