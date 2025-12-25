import PhotoBooth from './components/PhotoBooth';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-500 via-pink-500 to-red-500">
      <main className="container mx-auto px-4 py-8">
        <h1 className="text-4xl md:text-6xl font-bold text-white text-center mb-8">
          📸 포토부스
        </h1>
        <PhotoBooth />
      </main>
    </div>
  );
}
