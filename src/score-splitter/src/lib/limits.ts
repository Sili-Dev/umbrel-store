/** How long a job and its files are kept in the browser. */
export const JOB_TTL_MS = 24 * 3600_000;

/** Largest total size of the PDFs in one job, counted as they come out of the zip. */
export const MAX_UNPACKED_BYTES = 1024 ** 3;
