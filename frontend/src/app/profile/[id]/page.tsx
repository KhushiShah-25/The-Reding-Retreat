"use client";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Blog, blog_service, User, user_service } from "@/context/AppContext";
import BlogCard from "@/components/BlogCard";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Loading from "@/components/loading";
import { Facebook, Instagram, Linkedin } from "lucide-react";
import { useParams } from "next/navigation";

const UserProfilePage = () => {
  const [user, setUser] = useState<User | null>(null);
  const [stories, setStories] = useState<Blog[]>([]);

  const { id } = useParams<{ id: string }>();

  const fetchUser = useCallback(async () => {
    try {
      const { data } = await axios.get(`${user_service}/api/v1/user/${id}`);
      setUser(data);
    } catch (error) {
      console.log(error);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(fetchUser);
  }, [fetchUser]);

  useEffect(() => {
    let active = true;
    axios.get(`${blog_service}/api/v1/authors/${id}/blogs`)
      .then(({ data }) => { if (active) setStories(data); })
      .catch(() => { if (active) setStories([]); });
    return () => { active = false; };
  }, [id]);

  if (!user) {
    return <Loading />;
  }
  return (
    <div className="profile-page space-y-10">
      <Card className="w-full max-w-xl shadow-lg border rounded-2xl p-6">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-semibold">Profile</CardTitle>

          <CardContent className="flex flex-col items-center space-y-4">
            <Avatar className="w-28 h-28 border-4 border-gray-200 shadow-md cursor-pointer">
              <AvatarImage src={user?.image} alt="profile pic" />
            </Avatar>

            <div className="w-full space-y-2 text-center">
              <label className="font-medium">Name</label>
              <p>{user?.name}</p>
            </div>

            {user?.bio && (
              <div className="w-full space-y-2 text-center">
                <label className="font-medium">Bio</label>
                <p>{user.bio}</p>
              </div>
            )}

            <div className="flex gap-4 mt-3">
              {user?.instagram && (
                <a
                  href={user.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Instagram className="text-pink-500 text-2xl" />
                </a>
              )}

              {user?.facebook && (
                <a
                  href={user.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Facebook className="text-blue-500 text-2xl" />
                </a>
              )}

              {user?.linkedin && (
                <a
                  href={user.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Linkedin className="text-blue-700 text-2xl" />
                </a>
              )}
            </div>
          </CardContent>
        </CardHeader>
      </Card>
      <section className="w-full mt-10">
        <div className="reading-heading">
          <div><span className="section-eyebrow">FROM THIS AUTHOR</span><h2>Stories by {user.name}</h2></div>
          <Link className="story-read-more" href="/blogs">Reading room</Link>
        </div>
        {stories.length ? <div className="story-grid">{stories.map((story) => <BlogCard key={story.id} image={story.image} title={story.title} desc={story.description} id={story.id} time={story.create_at} category={story.category} readTime={story.read_time_minutes} tags={story.tags} />)}</div> : <p className="text-sm text-gray-600">No published stories yet.</p>}
      </section>
    </div>
  );
};

export default UserProfilePage;
