const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function triggerSignedUrlDownload(url, fileName = "certificate.pdf") {
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function downloadParticipantCertificate(fetchApi, certOrRegId) {
  const res = await fetchApi(`/certificates/${certOrRegId}/download`);
  if (!res?.success || !res.url) {
    throw new Error(res?.message || "Certificate is not available yet.");
  }

  triggerSignedUrlDownload(res.url, res.fileName || "certificate.pdf");
  return res;
}

export async function requestAndDownloadCertificate({
  fetchApi,
  registrationId,
  name,
  onStatusChange,
}) {
  const cleanName = String(name || "")
    .trim()
    .replace(/\s+/g, " ");
  if (cleanName.length < 2) {
    throw new Error("Please enter a valid name for your certificate.");
  }

  const res = await fetchApi("/certificates/request", {
    method: "POST",
    body: { registrationId, name: cleanName },
  });

  if (res?.status === "generated" && res.url) {
    triggerSignedUrlDownload(res.url, res.fileName || "certificate.pdf");
    return res.certificate;
  }

  onStatusChange?.("Generating...");

  const targetRegId = String(registrationId);
  for (let attempt = 0; attempt < 25; attempt++) {
    await sleep(1500);
    const listRes = await fetchApi("/certificates/my");
    const match = listRes?.certificates?.find(
      (c) => String(c.registrationId) === targetRegId,
    );

    if (match?.status === "failed") {
      throw new Error(
        match.lastError || "Failed to generate certificate PDF. Please retry.",
      );
    }

    if (
      match?.status === "generated" &&
      match._id &&
      match.participantName === cleanName
    ) {
      await downloadParticipantCertificate(fetchApi, match._id);
      return match;
    }
  }

  throw new Error(
    "Certificate is still generating in the background. Please try again in a few seconds.",
  );
}
