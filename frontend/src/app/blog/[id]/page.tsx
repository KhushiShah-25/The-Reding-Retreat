"use client";
import Loading from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  author_service,
  Blog,
  blog_service,
  useAppData,
  User,
} from "@/context/AppContext";
import axios from "axios";
import {
  Bookmark,
  BookmarkCheck,
  Edit,
  Trash2,
  Trash2Icon,
  User2,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import BlogCard from "@/components/BlogCard";

interface Comment {
  id: string;
  userid: string;
  comment: string;
  create_at: string;
  username: string;
}

const BlogPage = () => {
  const { isAuth, user, fetchBlogs, savedBlogs, getSavedBlogs } = useAppData();
  const router = useRouter();
  const { id } = useParams();
  const [blog, setBlog] = useState<Blog | null>(null);
  const [author, setAuthor] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);

  const [comments, setComments] = useState<Comment[]>([]);
  const [recommendations, setRecommendations] = useState<Blog[]>([]);

  const fetchComment = useCallback(async () => {
    try {
      const { data } = await axios.get(`${blog_service}/api/v1/comment/${id}`);
      setComments(data);
    } catch (error) {
      console.log(error);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(fetchComment);
  }, [fetchComment]);

  const [comment, setComment] = useState("");

  async function addComment() {
    try {
      setLoading(true);
      const token = Cookies.get("token");
      const { data } = await axios.post(
        `${blog_service}/api/v1/comment/${id}`,
        { comment },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      toast.success(data.message);
      setComment("");
      fetchComment();
    } catch {
      toast.error("Problem while adding comment");
    } finally {
      setLoading(false);
    }
  }

  const fetchSingleBlog = useCallback(async () => {
    try {
      const { data } = await axios.get(`${blog_service}/api/v1/blog/${id}`);
      setBlog(data.blog);
      setAuthor(data.author);
    } catch (error) {
      console.log(error);
    }
  }, [id]);

  const fetchRecommendations = useCallback(async () => {
    try {
      const { data } = await axios.get(`${blog_service}/api/v1/blog/${id}/recommendations`);
      setRecommendations(data);
    } catch {
      setRecommendations([]);
    }
  }, [id]);

  const deleteComment = async (id: string) => {
    if (confirm("Are you sure you want to delete this comment")) {
      try {
        setLoading(true);
        const token = Cookies.get("token");
        const { data } = await axios.delete(
          `${blog_service}/api/v1/comment/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        toast.success(data.message);
        fetchComment();
      } catch (error) {
        toast.error("Problem while deleting comment");
        console.log(error);
      } finally {
        setLoading(false);
      }
    }
  };

  async function deletBlog() {
    if (confirm("Are you sure you want to delete this blog")) {
      try {
        setLoading(true);
        const token = Cookies.get("token");
        const { data } = await axios.delete(
          `${author_service}/api/v1/blog/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        toast.success(data.message);
        router.push("/blogs");
        setTimeout(() => {
          fetchBlogs();
        }, 4000);
      } catch (error) {
        toast.error("Problem while deleting comment");
        console.log(error);
      } finally {
        setLoading(false);
      }
    }
  }

  const saved = Boolean(savedBlogs?.some((item) => item.blogid === id));

  async function saveBlog() {
    const token = Cookies.get("token");
    try {
      setLoading(true);
      const { data } = await axios.post(
        `${blog_service}/api/v1/save/${id}`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      toast.success(data.message);
      await getSavedBlogs();
    } catch {
      toast.error("Problem while saving blog");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(fetchSingleBlog);
  }, [fetchSingleBlog]);

  useEffect(() => {
    void Promise.resolve().then(fetchRecommendations);
  }, [fetchRecommendations]);

  if (!blog) {
    return <Loading />;
  }

  return (
    <div className="reader-article">
      <Card className="article-card">
        <CardHeader>
          <h1 className="text-3xl font-bold text-gray-900">{blog.title}</h1>
          <p className="article-byline">
            <Link
              className="flex items-center gap-2"
              href={`/profile/${author?._id}`}
            >
              <Image
                src={author?.image || "/file.svg"}
                width={32}
                height={32}
                unoptimized
                className="w-8 h-8 rounded-full"
                alt=""
              />
              {author?.name}
            </Link>
            {isAuth && (
              <Button
                variant={"ghost"}
                className="mx-3"
                size={"lg"}
                disabled={loading}
                onClick={saveBlog}
              >
                {saved ? <BookmarkCheck /> : <Bookmark />}
              </Button>
            )}
            {blog.author === user?._id && (
              <>
                <Button
                  size={"sm"}
                  onClick={() => router.push(`/blog/edit/${id}`)}
                >
                  <Edit />
                </Button>
                <Button
                  variant={"destructive"}
                  className="mx-2"
                  size={"sm"}
                  onClick={deletBlog}
                  disabled={loading}
                >
                  <Trash2Icon />
                </Button>
              </>
            )}
          </p>
          <div className="story-date mt-3">
            <span>{blog.read_time_minutes || 1} min read</span>
            {!!blog.tags?.length && <span className="story-tags">{blog.tags.map((tag) => <Link key={tag} href={`/blogs?tag=${encodeURIComponent(tag)}`}>#{tag}</Link>)}</span>}
          </div>
        </CardHeader>
        <CardContent>
          <Image
            src={blog.image || "/window.svg"}
            width={1200}
            height={640}
            unoptimized
            alt=""
            className="article-cover"
          />
          <p className="text-lg text-gray-700 mb-4">{blog.description}</p>
          <div
            className="article-prose prose max-w-none"
            dangerouslySetInnerHTML={{ __html: blog.blogcontent }}
          />
        </CardContent>
      </Card>

      {isAuth && (
        <Card className="comment-card">
          <CardHeader>
            <h3 className="text-xl font-semibold">Leave a comment</h3>
          </CardHeader>
          <CardContent>
            <Label htmlFor="comment">Your Comment</Label>
            <Input
              id="comment"
              placeholder="Type your comment here"
              className="my-2"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <Button onClick={addComment} disabled={loading}>
              {loading ? "Adding comment..." : "Post Comment"}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="comment-card">
        <CardHeader>
          <h3 className="text-lg font-medium">All Comments</h3>
        </CardHeader>
        <CardContent>
          {comments && comments.length > 0 ? (
            comments.map((e, i) => {
              return (
                <div key={i} className="border-b py-2 flex items-center gap-3">
                  <div>
                    <p className="font-semibold flex items-center gap-1">
                      <span className="user border border-gray-400 rounded-full p-1">
                        <User2 />
                      </span>
                      {e.username}
                    </p>
                    <p>{e.comment}</p>
                    <p className="text-xs text-gray-500">
                      {new Date(e.create_at).toLocaleString()}
                    </p>
                  </div>
                  {e.userid === user?._id && (
                    <Button
                      onClick={() => deleteComment(e.id)}
                      variant={"destructive"}
                      disabled={loading}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              );
            })
          ) : (
            <p>No Comments Yet</p>
          )}
        </CardContent>
      </Card>

      {recommendations.length > 0 && (
        <section className="article-recommendations" aria-labelledby="recommendations-heading">
          <div className="reading-heading">
            <div><span className="section-eyebrow">KEEP WANDERING</span><h2 id="recommendations-heading">More stories for you</h2></div>
          </div>
          <div className="story-grid">
            {recommendations.map((story) => <BlogCard key={story.id} image={story.image} title={story.title} desc={story.description} id={story.id} time={story.create_at} category={story.category} readTime={story.read_time_minutes} tags={story.tags} />)}
          </div>
        </section>
      )}
    </div>
  );
};

export default BlogPage;
