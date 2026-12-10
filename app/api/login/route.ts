// app/api/login/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { PiApiError, piMe } from "@/lib/piServer";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Server-side Supabase admin client
let admin: any = null;

function getAdminClient() {
  if (!admin && supabaseUrl && serviceRoleKey) {
    admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });
  }
  return admin;
}

export async function POST(req: Request) {
  let step = "Parsing request";
  try {
    const body = await req.json();
    const accessToken: string | undefined = body?.accessToken;
    const avatar_url = body?.avatar_url ?? null;
    const wallet_address = body?.wallet_address ?? null;

    step = "Verifying Pi access token";
    // Identity comes ONLY from Pi's /v2/me — never from the request body.
    let username: string;
    let pi_uid: string;
    const allowMock = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_PI_MOCK === "true";
    if (allowMock && !accessToken) {
      username = body?.username || "LocalUser";
      pi_uid = body?.pi_uid || "local_user_123";
      console.warn("⚠️ LOGIN: mock identity (dev only)", { username, pi_uid });
    } else {
      if (!accessToken) {
        return NextResponse.json({ error: "Missing Pi accessToken" }, { status: 400 });
      }
      try {
        const me = await piMe(accessToken);
        username = me.username;
        pi_uid = me.uid;
      } catch (e) {
        if (e instanceof PiApiError) {
          return NextResponse.json({ error: "Invalid Pi access token" }, { status: 401 });
        }
        throw e;
      }
    }

    step = "Checking env vars";

    // Check environment variables
    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      console.error("❌ Missing environment variables:", {
        hasUrl: !!supabaseUrl,
        hasServiceRole: !!serviceRoleKey,
        hasAnonKey: !!anonKey,
      });
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    step = "Creating email";
    // 1️⃣ Deterministic email
    const safe = pi_uid.replace(/[^a-zA-Z0-9]/g, "").slice(-12);
    const email = `${safe}@pi.mock`;

    step = "Checking existing user";
    // 2️⃣ Check if user exists by email OR by pi_uid in profiles
    const adminClient = getAdminClient();
    if (!adminClient) {
      throw new Error("Failed to initialize Supabase admin client at step: " + step);
    }
    
    // First, try to find user by checking profiles table for pi_uid
    const { data: existingProfile, error: profileLookupError } = await adminClient
      .from("profiles")
      .select("id, pi_uid, email")
      .eq("pi_uid", pi_uid)
      .maybeSingle();
    
    if (profileLookupError) {
      console.error("❌ Error looking up profile by pi_uid:", profileLookupError);
    }
    
    let existingUser = null;
    
    if (existingProfile) {
      // Get the auth user directly by ID
      try {
        const { data: userData, error: userError } = await adminClient.auth.admin.getUserById(existingProfile.id);
        if (!userError && userData?.user) {
          existingUser = userData.user;
        } else if (userError) {
          console.error("❌ Error getting user by ID:", userError);
        }
      } catch (err) {
        console.error("❌ Exception getting user by ID:", err);
      }
    }
    
    // If not found by profile ID, search by email
    if (!existingUser) {
      const { data: userList, error: listError } = await adminClient.auth.admin.listUsers();
      
      if (listError) {
        console.error("❌ Error listing users:", listError);
        throw new Error(`Failed to list users: ${listError.message}`);
      }
      
      existingUser = userList.users.find((u) => u.email === email);
      if (existingUser) {
      }
    }
    

    step = "Creating user if needed";
    // 3️⃣ Create user if missing
    let newUser = null;

    if (!existingUser) {
      let createResult;
      try {
        createResult = await adminClient.auth.admin.createUser({
          email,
          password: crypto.randomUUID(),
          email_confirm: true,
        });
      } catch (createErr: any) {
        console.error("❌ Exception creating user:", createErr);
        throw new Error(`Exception creating user: ${createErr?.message || JSON.stringify(createErr)}`);
      }

      if (createResult.error) {
        // If user already exists, fetch them instead of failing
        const errorMsg = createResult.error.message || "";
        if (errorMsg.includes("already been registered") || errorMsg.includes("already exists")) {
          
          // If we already found the profile earlier, use getUserById
          if (existingProfile) {
            try {
              const { data: userData2, error: userError2 } = await adminClient.auth.admin.getUserById(existingProfile.id);
              if (!userError2 && userData2?.user) {
                existingUser = userData2.user;
              }
            } catch (err) {
              console.error("❌ Error in getUserById during conflict:", err);
            }
          }
          
          // Fallback: search by email
          if (!existingUser) {
            const { data: userList2, error: listError2 } = await adminClient.auth.admin.listUsers();
            if (listError2) {
              throw new Error(`Failed to list users after create conflict: ${listError2.message}`);
            }
            existingUser = userList2.users.find((u) => u.email === email);
          }
          
          if (!existingUser) {
            throw new Error("Could not find existing user after create conflict (tried profile ID and email). The user may exist with a different email format or the profile ID doesn't match any auth user.");
          }
        } else {
          console.error("❌ Error creating user:", createResult.error);
          throw new Error(`Failed to create user: ${createResult.error.message || JSON.stringify(createResult.error)}`);
        }
      } else {
        newUser = createResult.data?.user;
        if (!newUser) {
          throw new Error("createUser returned no user data");
        }
      }
    }

    const authUser = existingUser || newUser;

    step = "Generating magic link";
    // 4️⃣ Generate a magic link and immediately use it to create a session
    const { data: linkData, error: linkErr } = await adminClient.auth.admin.generateLink({
      type: "magiclink",
      email,
    });

    if (linkErr) {
      console.error("❌ Magic link generation error:", linkErr);
      throw linkErr;
    }


    // Extract the hashed token directly from the response
    const hashedToken = linkData?.properties?.hashed_token;
    if (!hashedToken) throw new Error("No hashed token in magic link response");

    const verifyUrl = `${supabaseUrl}/auth/v1/verify`;

    step = "Verifying session";
    // 5️⃣ Use the hashed token to create a session via the REST API
    const sessionResponse = await fetch(verifyUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": anonKey,
      },
      body: JSON.stringify({
        token_hash: hashedToken,
        type: "magiclink",
      }),
    });

    const sessionData = await sessionResponse.json();

    if (!sessionResponse.ok) {
      console.error("❌ Session verification failed:", sessionResponse.status);
      throw new Error(`Session verification failed at step [${step}]: ${sessionData.error_description || sessionData.error}`);
    }

    // Tokens can be at top level or in session object
    const access_token = sessionData.access_token || sessionData.session?.access_token;
    const refresh_token = sessionData.refresh_token || sessionData.session?.refresh_token;

    if (!access_token || !refresh_token) {
      console.error("❌ No tokens in session response");
      throw new Error(`Failed to extract tokens from session at step [${step}]`);
    }


    step = "Upserting profile";
    // 6️⃣ Update or insert profile
    // IMPORTANT: only include wallet_address when Pi actually returned one.
    // Pi does NOT re-prompt for wallet_address on subsequent logins if permission
    // was already granted — it simply returns null. Overwriting with null would
    // silently erase a previously saved wallet address.
    const profilePayload: Record<string, any> = {
      id: authUser.id,
      username,
      pi_uid,
      email,
    };
    if (wallet_address) {
      if (!/^G[A-Z2-7]{55}$/.test(wallet_address)) {
        return NextResponse.json({ error: "Invalid wallet_address format" }, { status: 400 });
      }
      profilePayload.wallet_address = wallet_address;
    }
    const { error: profileErr } = await adminClient.from("profiles").upsert(profilePayload);

    if (profileErr) {
      console.error("❌ Profile upsert error:", profileErr);
      throw new Error(`Profile upsert failed at step [${step}]: ${profileErr.message}`);
    }


    step = "Ensuring membership";
    const { data: existingMembership, error: membershipLookupError } = await adminClient
      .from("memberships")
      .select("id")
      .eq("user_id", authUser.id)
      .maybeSingle();

    if (membershipLookupError) {
      console.error("❌ Membership lookup error:", membershipLookupError);
    }

    if (!existingMembership) {
      const { error: membershipInsertError } = await adminClient.from("memberships").insert({
        user_id: authUser.id,
        username,
        status: "active",
        started_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      if (membershipInsertError) {
        console.error("❌ Membership insert error:", membershipInsertError);
      }
    }

    // 7️⃣ Success response
    return NextResponse.json({
      success: true,
      user: {
        id: authUser.id,
        username,
        pi_uid,
        email,
      },
      access_token,
      refresh_token,
    });
  } catch (error: any) {
    console.error("❌ Login error at step [" + step + "]:", error);
    return NextResponse.json(
      { error: "Login failed. Please try again." },
      { status: 500 }
    );
  }
}
