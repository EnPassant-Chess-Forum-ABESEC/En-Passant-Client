const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function extractId(value) {
  if (!value) return "";
  if (typeof value === "object") return String(value._id || "");
  return String(value);
}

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
  const resolvedId = extractId(certOrRegId);
  const res = await fetchApi(`/certificates/${resolvedId}/download`);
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
  const targetRegId = extractId(registrationId);
  if (!targetRegId) {
    throw new Error("Invalid registration ID.");
  }

  const cleanName = String(name || "")
    .trim()
    .replace(/\s+/g, " ");
  if (cleanName.length < 2) {
    throw new Error("Please enter a valid name for your certificate.");
  }

  const res = await fetchApi("/certificates/request", {
    method: "POST",
    body: { registrationId: targetRegId, name: cleanName },
  });

  if (res?.status === "generated" && res.url) {
    triggerSignedUrlDownload(res.url, res.fileName || "certificate.pdf");
    return res.certificate
      ? {
          ...res.certificate,
          registrationId:
            extractId(res.certificate.registrationId) || targetRegId,
        }
      : res.certificate;
  }

  onStatusChange?.("Generating...");

  for (let attempt = 0; attempt < 25; attempt++) {
    await sleep(attempt === 0 ? 800 : 1500);
    const listRes = await fetchApi("/certificates/my");
    const match = listRes?.certificates?.find(
      (c) => extractId(c.registrationId) === targetRegId,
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
      return {
        ...match,
        registrationId: extractId(match.registrationId) || targetRegId,
      };
    }
  }

  throw new Error(
    "Certificate is still generating in the background. Please try again in a few seconds.",
  );
}
