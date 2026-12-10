import api from "./index.js";
import API_ENDPOINTS from "./endpoints.js";

export async function listProjects() {
  const response = await api.get(API_ENDPOINTS.PROJECTS.LIST);
  return response.data;
}

export async function getProject(id) {
  const response = await api.get(API_ENDPOINTS.PROJECTS.GET(id));
  return response.data;
}

export async function importProject(file, onUploadProgress) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post(API_ENDPOINTS.PROJECTS.CREATE, formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 0,
    onUploadProgress: (progress) => {
      if (!progress.total) return;
      onUploadProgress?.(
        Math.min(100, Math.round((progress.loaded / progress.total) * 100)),
      );
    },
  });
  return response.data;
}

export async function createProject(name) {
  const response = await api.post(API_ENDPOINTS.PROJECTS.CREATE, { name });
  return response.data;
}

export async function importProjectFolder(files, onUploadProgress) {
  const formData = new FormData();
  const firstPath = files[0]?.webkitRelativePath || files[0]?.name || "";
  const folderName = firstPath.split("/")[0];
  if (folderName) formData.append("name", folderName);
  formData.append(
    "filePaths",
    JSON.stringify(files.map((file) => file.webkitRelativePath || file.name)),
  );

  for (const file of files) {
    formData.append("files", file, file.webkitRelativePath || file.name);
  }

  const response = await api.post(API_ENDPOINTS.PROJECTS.CREATE, formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 0,
    onUploadProgress: (progress) => {
      if (!progress.total) return;
      onUploadProgress?.(
        Math.min(100, Math.round((progress.loaded / progress.total) * 100)),
      );
    },
  });
  return response.data;
}

export async function deleteProject(id) {
  const response = await api.delete(API_ENDPOINTS.PROJECTS.DELETE(id));
  return response.data;
}

export async function sendProjectMessage(
  id,
  { message, model, images, image, onUploadProgress },
) {
  const formData = new FormData();
  formData.append("message", message);
  formData.append("model", model);
  const imageFiles = Array.isArray(images) ? images : image ? [image] : [];
  for (const imageFile of imageFiles) {
    formData.append("images", imageFile);
  }

  const response = await api.post(API_ENDPOINTS.PROJECTS.CHAT(id), formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 0,
    onUploadProgress: (progress) => {
      if (!progress.total) return;
      onUploadProgress?.(
        Math.min(100, Math.round((progress.loaded / progress.total) * 100)),
      );
    },
  });
  return response.data;
}
