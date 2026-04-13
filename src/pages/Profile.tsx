import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";
import { Link } from "react-router-dom";
import heic2any from "heic2any";

const calendlySchema = z.string().trim().url("Must be a valid URL").refine(
  (url) => url.startsWith("https://calendly.com/"),
  "Must be a Calendly link (https://calendly.com/...)"
);

const googleCalendarSchema = z.string().trim().url("Must be a valid URL").refine(
  (url) => url.startsWith("https://calendar.google.com/calendar/appointments/"),
  "Must be a Google Calendar Appointment link (https://calendar.google.com/calendar/appointments/...)"
);

const profileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name must be less than 100 characters"),
  default_calendly_link: z.string().trim().optional().or(z.literal("")),
  default_google_calendar_link: z.string().trim().optional().or(z.literal("")),
  skool_profile: z.string().trim().url("Must be a valid URL").optional().or(z.literal("")),
  bio: z.string().trim().max(500, "Bio must be less than 500 characters").optional().or(z.literal("")),
});

interface Profile {
  id: string;
  name: string;
  default_calendly_link: string | null;
  default_google_calendar_link: string | null;
  skool_profile: string | null;
  avatar_url: string | null;
  bio: string | null;
}

interface Listing {
  id: string;
  name: string;
  description: string;
}

const Profile = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [name, setName] = useState("");
  const [calendlyLink, setCalendlyLink] = useState("");
  const [googleCalendarLink, setGoogleCalendarLink] = useState("");
  const [skoolProfile, setSkoolProfile] = useState("");
  const [bio, setBio] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  const isOwnProfile = !id || (user && id === user.id);

  useEffect(() => {
    const profileId = id || user?.id;
    if (profileId) {
      fetchProfile(profileId);
      if (!isOwnProfile) {
        fetchUserListings(profileId);
      }
    } else if (!id) {
      navigate("/auth");
    }
  }, [id, user, navigate, isOwnProfile]);

  const fetchProfile = async (profileId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", profileId)
        .single();

      if (error) throw error;

      setProfile(data);
      setName(data.name);
      setCalendlyLink(data.default_calendly_link || "");
      setGoogleCalendarLink(data.default_google_calendar_link || "");
      setSkoolProfile(data.skool_profile || "");
      setBio(data.bio || "");
      setAvatarPreview(data.avatar_url);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error loading profile",
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchUserListings = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("listings")
        .select("id, name, description")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setListings(data || []);
    } catch (error: any) {
      console.error("Error loading listings:", error);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({
          variant: "destructive",
          title: "File too large",
          description: "Avatar image must be less than 5MB",
        });
        return;
      }

      // Convert HEIC to JPEG if needed
      if (file.type === "image/heic" || file.name.toLowerCase().endsWith('.heic')) {
        try {
          const convertedBlob = await heic2any({
            blob: file,
            toType: "image/jpeg",
            quality: 0.9,
          });
          
          const convertedFile = new File(
            [Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob],
            file.name.replace(/\.heic$/i, '.jpg'),
            { type: "image/jpeg" }
          );
          
          setAvatarFile(convertedFile);
          setAvatarPreview(URL.createObjectURL(convertedFile));
        } catch (error) {
          toast({
            variant: "destructive",
            title: "Conversion failed",
            description: "Failed to convert HEIC image. Please try a different format.",
          });
          return;
        }
      } else {
        setAvatarFile(file);
        setAvatarPreview(URL.createObjectURL(file));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOwnProfile) return;

    setErrors({});
    setIsLoading(true);

    try {
      profileSchema.parse({
        name,
        default_calendly_link: calendlyLink,
        default_google_calendar_link: googleCalendarLink,
        skool_profile: skoolProfile,
        bio,
      });

      // Validate individual link formats if provided
      if (calendlyLink) {
        const calendlyResult = calendlySchema.safeParse(calendlyLink);
        if (!calendlyResult.success) {
          setErrors({ default_calendly_link: calendlyResult.error.errors[0].message });
          setIsLoading(false);
          return;
        }
      }

      if (googleCalendarLink) {
        const googleResult = googleCalendarSchema.safeParse(googleCalendarLink);
        if (!googleResult.success) {
          setErrors({ default_google_calendar_link: googleResult.error.errors[0].message });
          setIsLoading(false);
          return;
        }
      }

      let avatarUrl = profile?.avatar_url;

      // Upload avatar if a new one was selected
      if (avatarFile) {
        const fileExt = avatarFile.name.split('.').pop();
        const filePath = `${user.id}/avatar.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, avatarFile, { upsert: true });

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('avatars')
          .getPublicUrl(filePath);

        avatarUrl = publicUrl;
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          name,
          default_calendly_link: calendlyLink || null,
          default_google_calendar_link: googleCalendarLink || null,
          skool_profile: skoolProfile || null,
          avatar_url: avatarUrl,
          bio: bio || null,
        })
        .eq("id", user.id);

      if (error) throw error;

      toast({
        title: "Profile updated",
        description: "Your profile has been saved successfully.",
      });

      // Refresh profile data to show updated avatar
      await fetchProfile(user.id);
      navigate("/dashboard");
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0].toString()] = err.message;
          }
        });
        setErrors(newErrors);
      } else {
        toast({
          variant: "destructive",
          title: "Error updating profile",
          description: error.message,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">Loading profile...</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Profile not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isOwnProfile) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-6">
                <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center text-3xl font-semibold border-2 border-border overflow-hidden">
                  {profile.avatar_url ? (
                    <img 
                      src={profile.avatar_url} 
                      alt={profile.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{profile.name.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div>
                  <CardTitle className="text-3xl">
                    {profile.name}
                  </CardTitle>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h3 className="font-semibold mb-2">Bio</h3>
                {profile.bio ? (
                  <p className="text-muted-foreground whitespace-pre-wrap">{profile.bio}</p>
                ) : (
                  <p className="text-muted-foreground italic">No bio added yet</p>
                )}
              </div>
              
              <div>
                <h3 className="font-semibold mb-2">Skool Profile</h3>
                {profile.skool_profile ? (
                  <a 
                    href={profile.skool_profile} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    View Skool Profile
                  </a>
                ) : (
                  <p className="text-muted-foreground italic">No Skool profile linked</p>
                )}
              </div>

              <div>
                <h3 className="font-semibold mb-4">Listings by this user</h3>
                {listings.length > 0 ? (
                  <div className="space-y-3">
                    {listings.map((listing) => (
                      <Card key={listing.id}>
                        <CardHeader>
                          <CardTitle className="text-lg">
                            <Link to={`/listings/${listing.id}`} className="hover:text-primary">
                              {listing.name}
                            </Link>
                          </CardTitle>
                          <CardDescription className="line-clamp-2">
                            {listing.description}
                          </CardDescription>
                        </CardHeader>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground italic">No listings yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>My Profile</CardTitle>
            <CardDescription>Update your profile information</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="avatar">Profile Picture</Label>
                <div className="flex items-center gap-4">
                  {avatarPreview && (
                    <img 
                      src={avatarPreview} 
                      alt="Avatar preview"
                      className="w-20 h-20 rounded-full object-cover border-2 border-border"
                    />
                  )}
                  <Input
                    id="avatar"
                    type="file"
                    accept="image/*,.heic"
                    onChange={handleAvatarChange}
                    className="cursor-pointer"
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  Upload an image (max 5MB)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-base font-medium">Default Scheduling Links</Label>
                  <p className="text-sm text-muted-foreground">
                    These will be pre-filled when creating listings
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="default_calendly_link">Calendly Link</Label>
                  <Input
                    id="default_calendly_link"
                    type="url"
                    value={calendlyLink}
                    onChange={(e) => setCalendlyLink(e.target.value)}
                    placeholder="https://calendly.com/yourname/meeting"
                  />
                  {errors.default_calendly_link && (
                    <p className="text-sm text-destructive">{errors.default_calendly_link}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="default_google_calendar_link">Google Calendar Appointment Link</Label>
                  <Input
                    id="default_google_calendar_link"
                    type="text"
                    value={googleCalendarLink}
                    onChange={(e) => setGoogleCalendarLink(e.target.value)}
                    placeholder="https://calendar.google.com/calendar/appointments/..."
                  />
                  {errors.default_google_calendar_link && (
                    <p className="text-sm text-destructive">{errors.default_google_calendar_link}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="skool_profile">Skool Profile</Label>
                <Input
                  id="skool_profile"
                  type="url"
                  value={skoolProfile}
                  onChange={(e) => setSkoolProfile(e.target.value)}
                  placeholder="https://www.skool.com/your-profile"
                />
                {errors.skool_profile && (
                  <p className="text-sm text-destructive">{errors.skool_profile}</p>
                )}
                <p className="text-sm text-muted-foreground">
                  This will be visible on your public profile
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea
                  id="bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell others about yourself..."
                  rows={4}
                />
                {errors.bio && (
                  <p className="text-sm text-destructive">{errors.bio}</p>
                )}
                <p className="text-sm text-muted-foreground">
                  Share a bit about yourself (max 500 characters)
                </p>
              </div>

              <div className="flex gap-4">
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Saving..." : "Save Profile"}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate("/dashboard")}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Profile;
