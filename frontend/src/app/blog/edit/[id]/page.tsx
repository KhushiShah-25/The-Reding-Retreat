"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import React, { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Cookies from "js-cookie";
import axios from "axios";
import {
  author_service,
  blog_service,
  blogCategories,
  useAppData,
} from "@/context/AppContext";
import toast from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";

const JoditEditor = dynamic(() => import("jodit-react"), { ssr: false });

interface BlogFormData {
  title: string;
  description: string;
  category: string;
  image: File | null;
  blogcontent: string;
  tags: string;
}

const EditBlogPage = () => {
  const editor = useRef(null);
  const [content, setContent] = useState("");

  const { fetchBlogs } = useAppData();

  const { id } = useParams();
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<BlogFormData>({
    title: "",
    description: "",
    category: "",
    image: null,
    blogcontent: "",
    tags: "",
  });

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFormData({ ...formData, image: file });
  };

  const config = useMemo(
    () => ({
      readonly: false, // all options from https://xdsoft.net/jodit/docs/,
      placeholder: "Start typings...",
    }),
    []
  );

  const [existingImage, setExistingImage] = useState("");
  const [currentStatus, setCurrentStatus] = useState<"draft" | "published">("published");

  useEffect(() => {
    const fetchBlog = async () => {
      setLoading(true);
      try {
        const token = Cookies.get("token");
        let blog;
        try {
          const { data } = await axios.get(`${author_service}/api/v1/blog/drafts/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          blog = data;
        } catch {
          const { data } = await axios.get(`${blog_service}/api/v1/blog/${id}`);
          blog = data.blog;
        }

        setFormData({
          title: blog.title,
          description: blog.description,
          category: blog.category,
          image: null,
          blogcontent: blog.blogcontent,
          tags: Array.isArray(blog.tags) ? blog.tags.join(", ") : "",
        });

        setContent(blog.blogcontent);
        setExistingImage(blog.image);
        setCurrentStatus(blog.status === "draft" ? "draft" : "published");
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchBlog();
  }, [id]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status = submitter?.dataset.status === "draft" ? "draft" : "published";
    setLoading(true);

    const fromDataToSend = new FormData();

    fromDataToSend.append("title", formData.title);
    fromDataToSend.append("description", formData.description);
    fromDataToSend.append("blogcontent", formData.blogcontent);
    fromDataToSend.append("category", formData.category);
    fromDataToSend.append("tags", formData.tags);
    fromDataToSend.append("status", status);

    if (formData.image) {
      fromDataToSend.append("file", formData.image);
    }

    try {
      const token = Cookies.get("token");
      const { data } = await axios.post(
        `${author_service}/api/v1/blog/${id}`,
        fromDataToSend,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast.success(data.message);
      setCurrentStatus(status);
      await fetchBlogs();
      if (status === "published") router.push(`/blog/${id}`);
    } catch {
      toast.error("Error while adding blog");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="editor-page">
      <Card className="editor-card">
        <CardHeader>
          <p className="editor-heading-kicker">Your writing desk</p>
          <h2 className="editor-heading-title">Shape your story</h2>
          <p className="editor-heading-copy">Polish the details, keep what you love, and save your next draft.</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Label>Title</Label>
            <div className="flex justify-center items-center gap-2">
              <Input
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                placeholder="Enter Blog title"
                required
              />
            </div>

            <Label>Description</Label>
            <div className="flex justify-center items-center gap-2">
              <Input
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder="Enter Blog description"
                required
              />
            </div>

            <Label>Category</Label>
            <Select
              onValueChange={(value: string) =>
                setFormData({ ...formData, category: value })
              }
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={formData.category || "Select category"}
                />
              </SelectTrigger>
              <SelectContent>
                {blogCategories?.map((e, i) => (
                  <SelectItem key={i} value={e}>
                    {e}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div>
              <Label htmlFor="story-tags">Tags</Label>
              <Input id="story-tags" name="tags" value={formData.tags} onChange={handleInputChange} placeholder="books, slow living, creativity" />
              <p className="text-sm text-muted-foreground">Separate up to eight tags with commas.</p>
            </div>

            <div>
              <Label>Image Upload</Label>
              {existingImage && !formData.image && (
                <Image
                  src={existingImage || "/window.svg"}
                  width={160}
                  height={160}
                  unoptimized
                  className="w-40 h-40 object-cover rounded mb-2"
                  alt=""
                />
              )}
              <Input type="file" accept="image/*" onChange={handleFileChange} />
            </div>

            <div>
              <Label>Blog Content</Label>
              <div className="flex justify-between items-center mb-2">
                <p className="text-sm text-muted-foreground">
                  Paste you blog or type here. You can use rich text formatting.
                  Please add image after improving your grammer
                </p>
              </div>
              <JoditEditor
                ref={editor}
                value={content}
                config={config}
                tabIndex={1}
                onBlur={(newContent) => {
                  setContent(newContent);
                  setFormData({ ...formData, blogcontent: newContent });
                }}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Button type="submit" data-status="draft" variant="outline" disabled={loading}>
                {loading ? "Saving…" : "Save draft"}
              </Button>
              <Button type="submit" data-status="published" disabled={loading}>
                {loading ? "Publishing…" : currentStatus === "draft" ? "Publish story" : "Save changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default EditBlogPage;
