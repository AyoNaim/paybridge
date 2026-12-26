
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { apiClient } from "./api-client";
import type { ProjectRecord } from "./types";

interface ProjectContextType {
  projects: ProjectRecord[];
  activeProject: ProjectRecord | null;
  activeProjectId: string | null;
  loading: boolean;
  error: string | null;
  setActiveProject: (projectId: string | null) => void;
  createProject: (
    name: string,
    description?: string,
  ) => Promise<ProjectRecord | null>;
  loadProjects: () => Promise<void>;
  selectFirstProject: () => void;
}

const STORAGE_KEY = "paybridge_active_project";

const ProjectContext = createContext<ProjectContextType | null>(null);

function getStoredProjectId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function persistProjectId(projectId: string | null) {
  try {
    if (projectId) {
      localStorage.setItem(STORAGE_KEY, projectId);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // localStorage may not be available.
  }
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );

  // Load projects independently of active project selection.
  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiClient.getProjects();
      const data = response.data ?? [];

      setProjects(data);

      setActiveProjectId((currentId) => {
        // Keep the current selection if it still exists.
        if (currentId && data.some((project) => project.id === currentId)) {
          return currentId;
        }

        // Otherwise, restore the previously selected project.
        const storedId = getStoredProjectId();

        if (storedId && data.some((project) => project.id === storedId)) {
          return storedId;
        }

        // Otherwise, use the backend's default or the first project.
        const defaultId =
          response.defaultProject?.id ?? data[0]?.id ?? null;

        persistProjectId(defaultId);

        return defaultId;
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load projects.";

      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch the project list when the provider mounts.
  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  // Change the active project and persist the selection.
  const setActiveProject = useCallback((projectId: string | null) => {
    setActiveProjectId(projectId);
    persistProjectId(projectId);
  }, []);

  // Create a project and immediately activate it.
  const createProject = useCallback(
    async (name: string, description?: string) => {
      try {
        const response = await apiClient.createProject({
          name,
          ...(description !== undefined && { description }),
        });

        const project = response.data as ProjectRecord;

        setProjects((previousProjects) => [
          project,
          ...previousProjects.filter((p) => p.id !== project.id),
        ]);

        setActiveProject(project.id);

        toast.success(`Project "${project.name}" created`, {
          description: "It is now your active project.",
        });

        return project;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to create project.";

        setError(message);

        toast.error("Could not create project", {
          description: message,
        });

        return null;
      }
    },
    [setActiveProject],
  );

  // Select the first available project.
  const selectFirstProject = useCallback(() => {
    const firstProjectId = projects[0]?.id ?? null;
    setActiveProject(firstProjectId);
  }, [projects, setActiveProject]);

  const value: ProjectContextType = {
    projects,
    activeProject,
    activeProjectId,
    loading,
    error,
    setActiveProject,
    createProject,
    loadProjects,
    selectFirstProject,
  };

  return (
    <ProjectContext.Provider value={value}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const context = useContext(ProjectContext);

  if (!context) {
    throw new Error("useProject must be used within a ProjectProvider");
  }

  return context;
}
