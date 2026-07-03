export async function uploadComplaintPhoto(id: number, file: File, token: string | null) {
  const formData = new FormData();
  formData.append("photo", file);

  const headers: HeadersInit = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`/api/complaints/${id}/photo`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    throw new Error("Failed to upload photo");
  }

  return response.json();
}
