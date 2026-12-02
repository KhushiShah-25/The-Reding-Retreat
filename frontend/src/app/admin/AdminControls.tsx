"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCallback, useEffect, useState } from "react";

interface AdminUser {
  _id: string;
  name: string;
  email: string;
  createdAt?: string;
}

interface AdminBlog {
  id: number;
  title: string;
  category: string;
  author: string;
  create_at: string;
  status?: string;
}

export default function AdminControls() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [blogs, setBlogs] = useState<AdminBlog[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingBlog, setPendingBlog] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/data", { cache: "no-store" });
      const data = (await response.json()) as {
        users?: AdminUser[];
        blogs?: AdminBlog[];
        message?: string;
      };
      if (!response.ok) throw new Error(data.message || "Could not load admin data.");
      setUsers(data.users || []);
      setBlogs(data.blogs || []);
      setError("");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load admin data. Try again shortly."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  async function removeBlog(blog: AdminBlog) {
    if (!window.confirm(`Remove “${blog.title}” and its comments?`)) return;

    setPendingBlog(blog.id);
    try {
      const response = await fetch(`/api/admin/blogs/${blog.id}`, { method: "DELETE" });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) throw new Error(result.message || "Could not remove this blog.");
      setBlogs((current) => current.filter((item) => item.id !== blog.id));
      setError("");
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Could not remove this blog. Refresh the page and try again."
      );
    } finally {
      setPendingBlog(null);
    }
  }

  async function setBlogVisibility(blog: AdminBlog) {
    const status = blog.status === "hidden" ? "published" : "hidden";
    setPendingBlog(blog.id);
    try {
      const response = await fetch(`/api/admin/blogs/${blog.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = (await response.json()) as { message?: string; blog?: { status: string } };
      if (!response.ok) throw new Error(result.message || "Could not update story visibility.");
      setBlogs((current) => current.map((item) => item.id === blog.id ? { ...item, status: result.blog?.status || status } : item));
      setError("");
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update story visibility.");
    } finally {
      setPendingBlog(null);
    }
  }

  return (
    <section className="mt-6 grid gap-6 lg:grid-cols-2" aria-label="Admin management">
      <Card>
        <CardHeader>
          <CardTitle>Users</CardTitle>
          <CardDescription>Most recent accounts, up to 100.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-600">Loading users…</p>
          ) : users.length === 0 ? (
            <p className="text-sm text-gray-600">No users found.</p>
          ) : (
            <ul className="divide-y">
              {users.map((user) => (
                <li key={user._id} className="py-3">
                  <p className="font-medium">{user.name}</p>
                  <p className="text-sm text-gray-600">{user.email}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Blog moderation</CardTitle>
              <CardDescription>Hide or restore a story, or remove it and its comments and saved entries.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-600">Loading blogs…</p>
          ) : blogs.length === 0 ? (
            <p className="text-sm text-gray-600">No blogs found.</p>
          ) : (
            <ul className="divide-y">
              {blogs.map((blog) => (
                <li key={blog.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{blog.title}</p>
                    <p className="text-sm text-gray-600">{blog.category} · {blog.status || "published"}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={pendingBlog === blog.id} onClick={() => void setBlogVisibility(blog)}>
                      {pendingBlog === blog.id ? "Saving…" : blog.status === "hidden" ? "Restore" : "Hide"}
                    </Button>
                    <Button type="button" size="sm" variant="destructive" disabled={pendingBlog === blog.id} onClick={() => void removeBlog(blog)}>
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {error && (
        <p role="alert" className="text-sm text-red-700 lg:col-span-2">
          {error}
        </p>
      )}
    </section>
  );
}
