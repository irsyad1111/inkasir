<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Blog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class BlogController extends Controller
{
    /**
     * Display a listing of all blogs (SuperAdmin).
     */
    public function index(Request $request)
    {
        $blogs = Blog::when($request->search, function ($q) use ($request) {
                $q->where('title', 'like', "%{$request->search}%")
                  ->orWhere('author', 'like', "%{$request->search}%");
            })
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->latest()
            ->paginate($request->per_page ?? 15);

        // Append public URLs
        $blogs->getCollection()->transform(function ($blog) {
            $blog->image_url = $blog->image ? Storage::disk('public')->url($blog->image) : null;
            $blog->video_url = $blog->video ? (str_starts_with($blog->video, 'http') ? $blog->video : Storage::disk('public')->url($blog->video)) : null;
            return $blog;
        });

        return response()->json($blogs);
    }

    /**
     * Store a newly created blog in storage.
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'title'   => 'required|string|max:255',
            'slug'    => 'required|string|max:255|unique:blogs,slug',
            'content' => 'required|string',
            'image'   => 'nullable|string|max:255',
            'video'   => 'nullable|string|max:1000',
            'author'  => 'nullable|string|max:100',
            'status'  => 'nullable|string|in:draft,published',
        ]);

        if (empty($data['author'])) {
            $data['author'] = 'Admin';
        }
        if (empty($data['status'])) {
            $data['status'] = 'published';
        }

        $blog = Blog::create($data);
        $blog->image_url = $blog->image ? Storage::disk('public')->url($blog->image) : null;
        $blog->video_url = $blog->video ? (str_starts_with($blog->video, 'http') ? $blog->video : Storage::disk('public')->url($blog->video)) : null;

        return response()->json([
            'message' => 'Blog baru berhasil ditambahkan.',
            'blog'    => $blog
        ], 201);
    }

    /**
     * Display the specified blog details.
     */
    public function show(Blog $blog)
    {
        $blog->image_url = $blog->image ? Storage::disk('public')->url($blog->image) : null;
        $blog->video_url = $blog->video ? (str_starts_with($blog->video, 'http') ? $blog->video : Storage::disk('public')->url($blog->video)) : null;
        return response()->json($blog);
    }

    /**
     * Update the specified blog in storage.
     */
    public function update(Request $request, Blog $blog)
    {
        $data = $request->validate([
            'title'   => 'required|string|max:255',
            'slug'    => 'required|string|max:255|unique:blogs,slug,' . $blog->id,
            'content' => 'required|string',
            'image'   => 'nullable|string|max:255',
            'video'   => 'nullable|string|max:1000',
            'author'  => 'nullable|string|max:100',
            'status'  => 'nullable|string|in:draft,published',
        ]);

        if (empty($data['author'])) {
            $data['author'] = 'Admin';
        }

        // Delete old image if replaced or removed
        if ($blog->image && $blog->image !== ($data['image'] ?? null)) {
            if (Storage::disk('public')->exists($blog->image)) {
                Storage::disk('public')->delete($blog->image);
            }
        }

        // Delete old video if replaced or removed
        if ($blog->video && $blog->video !== ($data['video'] ?? null)) {
            if (!str_starts_with($blog->video, 'http') && Storage::disk('public')->exists($blog->video)) {
                Storage::disk('public')->delete($blog->video);
            }
        }

        $blog->update($data);
        $blog->image_url = $blog->image ? Storage::disk('public')->url($blog->image) : null;
        $blog->video_url = $blog->video ? (str_starts_with($blog->video, 'http') ? $blog->video : Storage::disk('public')->url($blog->video)) : null;

        return response()->json([
            'message' => 'Blog berhasil diperbarui.',
            'blog'    => $blog
        ]);
    }

    /**
     * Remove the specified blog from storage.
     */
    public function destroy(Blog $blog)
    {
        if ($blog->image && Storage::disk('public')->exists($blog->image)) {
            Storage::disk('public')->delete($blog->image);
        }

        if ($blog->video && !str_starts_with($blog->video, 'http') && Storage::disk('public')->exists($blog->video)) {
            Storage::disk('public')->delete($blog->video);
        }

        $blog->delete();

        return response()->json([
            'message' => 'Blog berhasil dihapus.'
        ]);
    }

    /**
     * Upload banner image for blogs.
     */
    public function uploadImage(Request $request)
    {
        $request->validate([
            'image' => 'required|image|mimes:jpeg,jpg,png,webp|max:2048',
        ]);

        $path = $request->file('image')->store('blogs', 'public');

        return response()->json([
            'message'       => 'Gambar berhasil diupload.',
            'relative_path' => $path,
            'image_url'     => Storage::disk('public')->url($path),
        ]);
    }

    /**
     * Upload video for blogs.
     */
    public function uploadVideo(Request $request)
    {
        $request->validate([
            'video' => 'required|mimes:mp4,mov,avi,webm,mkv|max:25600', // max 25MB
        ]);

        $path = $request->file('video')->store('blogs', 'public');

        return response()->json([
            'message'       => 'Video berhasil diupload.',
            'relative_path' => $path,
            'video_url'     => Storage::disk('public')->url($path),
        ]);
    }

    /**
     * Get published blogs for landing page.
     */
    public function publicIndex()
    {
        $blogs = Blog::where('status', 'published')
            ->latest()
            ->get()
            ->map(function ($blog) {
                $blog->image_url = $blog->image ? Storage::disk('public')->url($blog->image) : null;
                $blog->video_url = $blog->video ? (str_starts_with($blog->video, 'http') ? $blog->video : Storage::disk('public')->url($blog->video)) : null;
                return $blog;
            });

        return response()->json($blogs);
    }

    /**
     * Get a specific published blog by slug.
     */
    public function publicShow($slug)
    {
        $blog = Blog::where('slug', $slug)
            ->where('status', 'published')
            ->firstOrFail();

        $blog->image_url = $blog->image ? Storage::disk('public')->url($blog->image) : null;
        $blog->video_url = $blog->video ? (str_starts_with($blog->video, 'http') ? $blog->video : Storage::disk('public')->url($blog->video)) : null;

        return response()->json($blog);
    }
}
