// Private files have a new short-lived link each time, so the link is requested on click.

export const viewPrivateFile = async (getLink) => {
  // Opened before the request, otherwise the browser blocks it as a pop-up
  const tab = window.open("", "_blank");
  try {
    const { url } = await getLink();
    if (!tab) throw Object.assign(new Error(), { userMessage: "Allow pop-ups for this site to view the file." });
    tab.opener = null;
    tab.location.replace(url);
  } catch (err) {
    tab?.close();
    throw err;
  }
};

// The link must be a download link: the browser then saves the file and stays on the page
export const downloadPrivateFile = async (getLink) => {
  const { url } = await getLink();
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.rel = "noopener noreferrer";
  anchor.click();
};
