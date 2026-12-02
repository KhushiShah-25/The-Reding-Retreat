"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import axios from "axios";
import { useAppData, user_service } from "@/context/AppContext";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { SignInButton, useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Loading from "@/components/loading";

const LoginPage = () => {
  const { isAuth, loading } = useAppData();
  const router = useRouter();

  useEffect(() => {
    if (isAuth) router.replace("/blogs");
  }, [isAuth, router]);

  if (isAuth) return null;

  if (loading) return <Loading />;

  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <div className="login-page">
        <Card className="login-card">
          <CardHeader>
            <CardTitle>Set up Clerk sign in</CardTitle>
            <CardDescription>
              Run <code>npm run setup:clerk</code> in the frontend folder to
              create local Clerk development keys.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return <ClerkLogin />;
};

function ClerkLogin() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { setIsAuth, setUser, getSavedBlogs } = useAppData();
  const [isExchanging, setIsExchanging] = useState(false);
  const [loginError, setLoginError] = useState("");
  const autoExchangeAttempted = useRef(false);
  const router = useRouter();

  const exchangeClerkSession = useCallback(async () => {
    if (!isSignedIn || isExchanging) return;
    setIsExchanging(true);
    setLoginError("");
    try {
      const clerkToken = await getToken();
      if (!clerkToken) throw new Error("Clerk session token is missing");

      const { data } = await axios.post(
        `${user_service}/api/v1/login`,
        {},
        { headers: { Authorization: `Bearer ${clerkToken}` } }
      );

      Cookies.set("token", data.token, {
        expires: 1 / 24,
        secure: window.location.protocol === "https:",
        sameSite: "lax",
        path: "/",
      });
      setUser(data.user);
      setIsAuth(true);
      await getSavedBlogs();
      toast.success(data.message);
      router.replace("/blogs");
    } catch {
      setLoginError(
        "Could not finish signing in. Confirm the user service is running and try again."
      );
      toast.error("Could not finish signing in");
    } finally {
      setIsExchanging(false);
    }
  }, [getSavedBlogs, getToken, isExchanging, isSignedIn, router, setIsAuth, setUser]);

  useEffect(() => {
    if (!isSignedIn) {
      autoExchangeAttempted.current = false;
      return;
    }
    if (isLoaded && !autoExchangeAttempted.current) {
      autoExchangeAttempted.current = true;
      void exchangeClerkSession();
    }
  }, [exchangeClerkSession, isLoaded, isSignedIn]);

  return (
    <div className="login-page">
      <Card className="login-card">
        <CardHeader>
          <CardTitle>Login to The Reading Retreat</CardTitle>
          <CardDescription>Your go to blog app</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoaded && isSignedIn ? (
            <Button className="w-full" onClick={() => void exchangeClerkSession()} disabled={isExchanging}>
              {isExchanging ? "Signing in…" : "Continue to Reading Retreat"}
            </Button>
          ) : (
            <SignInButton mode="modal">
              <Button className="w-full" disabled={!isLoaded}>
                Sign in with Clerk
              </Button>
            </SignInButton>
          )}
          {loginError && <p className="mt-3 text-sm text-red-600">{loginError}</p>}
        </CardContent>
      </Card>
    </div>
  );
}

export default LoginPage;
