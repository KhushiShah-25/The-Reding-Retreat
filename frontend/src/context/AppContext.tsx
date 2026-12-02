"use client";

import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import Cookies from "js-cookie";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";

export const user_service =
  process.env.NEXT_PUBLIC_USER_SERVICE_URL || "http://localhost:5000";
export const author_service =
  process.env.NEXT_PUBLIC_AUTHOR_SERVICE_URL || "http://localhost:5001";
export const blog_service =
  process.env.NEXT_PUBLIC_BLOG_SERVICE_URL || "http://localhost:5002";

export const blogCategories = [
  "Technology",
  "Health",
  "Finance",
  "Travel",
  "Education",
  "Entertainment",
  "Study",
];

export interface User {
  _id: string;
  name: string;
  email: string;
  image: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  bio: string;
}

export interface Blog {
  id: string;
  title: string;
  description: string;
  blogcontent: string;
  image: string;
  category: string;
  author: string;
  create_at: string;
  tags?: string[];
  read_time_minutes?: number;
  status?: "draft" | "published" | "hidden";
}

interface SavedBlogType extends Blog {
  id: string;
  userid: string;
  blogid: string;
  saved_at: string;
}

interface AppContextType {
  user: User | null;
  loading: boolean;
  isAuth: boolean;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  setLoading: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAuth: React.Dispatch<React.SetStateAction<boolean>>;
  logoutUser: () => Promise<void>;
  blogs: Blog[] | null;
  blogLoading: boolean;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  searchQuery: string;
  setCategory: React.Dispatch<React.SetStateAction<string>>;
  setTag: React.Dispatch<React.SetStateAction<string>>;
  category: string;
  tag: string;
  fetchBlogs: () => Promise<void>;
  savedBlogs: SavedBlogType[] | null;
  getSavedBlogs: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
}

export const AppProvider: React.FC<AppProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuth, setIsAuth] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    await Promise.resolve();
    const token = Cookies.get("token");
    if (!token) {
      setUser(null);
      setIsAuth(false);
      setLoading(false);
      return;
    }

    try {
      const { data } = await axios.get(`${user_service}/api/v1/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setUser(data);
      setIsAuth(true);
      setLoading(false);
    } catch {
      Cookies.remove("token");
      setUser(null);
      setIsAuth(false);
      setLoading(false);
    }
  }, []);

  const [blogLoading, setBlogLoading] = useState(true);

  const [blogs, setBlogs] = useState<Blog[] | null>(null);
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchBlogs = useCallback(async () => {
    await Promise.resolve();
    setBlogLoading(true);
    try {
      const { data } = await axios.get(
        `${blog_service}/api/v1/blog/all?${new URLSearchParams({ searchQuery, category, tag })}`
      );

      setBlogs(data);
    } catch (error) {
      console.log(error);
    } finally {
      setBlogLoading(false);
    }
  }, [category, searchQuery, tag]);

  const [savedBlogs, setSavedBlogs] = useState<SavedBlogType[] | null>(null);

  const getSavedBlogs = useCallback(async () => {
    await Promise.resolve();
    const token = Cookies.get("token");
    if (!token) {
      setSavedBlogs([]);
      return;
    }

    try {
      const { data } = await axios.get(
        `${blog_service}/api/v1/blog/saved/all`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setSavedBlogs(data);
    } catch (error) {
      console.log(error);
    }
  }, []);

  async function logoutUser() {
    Cookies.remove("token");
    setUser(null);
    setIsAuth(false);
    setSavedBlogs([]);

    toast.success("user Logged Out");
  }

  useEffect(() => {
    void Promise.resolve().then(fetchUser);
    void Promise.resolve().then(getSavedBlogs);
  }, [fetchUser, getSavedBlogs]);

  useEffect(() => {
    void Promise.resolve().then(fetchBlogs);
  }, [fetchBlogs]);
  return (
    <AppContext.Provider
      value={{
        user,
        setIsAuth,
        isAuth,
        setLoading,
        loading,
        setUser,
        logoutUser,
        blogs,
        blogLoading,
        setCategory,
        category,
        setTag,
        tag,
        setSearchQuery,
        searchQuery,
        fetchBlogs,
        savedBlogs,
        getSavedBlogs,
      }}
    >
      {children}
      <Toaster />
    </AppContext.Provider>
  );
};

export const useAppData = (): AppContextType => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useappdata must be used within AppProvider");
  }
  return context;
};
