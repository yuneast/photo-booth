'use client';

import { useRef, useState, useEffect } from 'react';

type Filter = 'none' | 'grayscale' | 'sepia' | 'blur' | 'brightness' | 'contrast' | 'hue-rotate';

interface Sticker {
  id: string;
  emoji: string;
  x: number;
  y: number;
  size: number;
}

export default function PhotoBooth() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<Filter>('none');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isMirrored, setIsMirrored] = useState(true);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [draggingSticker, setDraggingSticker] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const availableStickers = [
    '😀', '😎', '🥳', '😍', '🤩', '😂', '🥰', '😇',
    '🎉', '🎊', '🎈', '🎁', '⭐', '✨', '💫', '🌟',
    '❤️', '💕', '💖', '💗', '💝', '🌹', '🌺', '🌸',
    '👑', '🎭', '🎪', '🎨', '🎬', '🎤', '🎧', '🎮',
    '🤮', '🤬', '🥵', '🎀', '🦦'
  ];

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  // 비디오 요소가 다시 렌더링될 때 스트림 재연결
  useEffect(() => {
    if (!capturedImage && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [capturedImage]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsStreaming(true);
      }
    } catch (error) {
      console.error('카메라 접근 오류:', error);
      alert('카메라에 접근할 수 없습니다. 권한을 확인해주세요.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      const tracks = streamRef.current.getTracks();
      tracks.forEach(track => track.stop());
      streamRef.current = null;
      setIsStreaming(false);
    }
  };

  const startCountdown = () => {
    setCountdown(3);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev === 1) {
          clearInterval(interval);
          setTimeout(() => {
            capturePhoto();
            setCountdown(null);
          }, 1000);
          return 0;
        }
        return prev ? prev - 1 : null;
      });
    }, 1000);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current && videoContainerRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        context.save();

        // 좌우반전 적용
        if (isMirrored) {
          context.translate(canvas.width, 0);
          context.scale(-1, 1);
        }

        // 필터 적용
        context.filter = getFilterStyle(selectedFilter);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        context.restore();

        // 스티커 그리기 (transform 밖에서)
        const containerRect = videoContainerRef.current.getBoundingClientRect();
        stickers.forEach((sticker) => {
          const scaleX = canvas.width / containerRect.width;
          const scaleY = canvas.height / containerRect.height;

          let stickerX = sticker.x * scaleX;
          const stickerY = sticker.y * scaleY;
          const stickerSize = sticker.size * scaleX;

          // 좌우반전 모드일 때 스티커 위치를 좌우 반전
          if (isMirrored) {
            stickerX = canvas.width - stickerX - stickerSize;
          }

          context.font = `${stickerSize}px Arial`;
          context.fillText(sticker.emoji, stickerX, stickerY + stickerSize);
        });

        const imageData = canvas.toDataURL('image/png');
        setCapturedImage(imageData);
      }
    }
  };

  const getFilterStyle = (filter: Filter): string => {
    const filters = {
      none: 'none',
      grayscale: 'grayscale(100%)',
      sepia: 'sepia(100%)',
      blur: 'blur(3px)',
      brightness: 'brightness(150%)',
      contrast: 'contrast(200%)',
      'hue-rotate': 'hue-rotate(90deg)',
    };
    return filters[filter];
  };

  const downloadPhoto = () => {
    if (capturedImage) {
      const link = document.createElement('a');
      link.href = capturedImage;
      link.download = `photo-booth-${Date.now()}.png`;
      link.click();
    }
  };

  const retakePhoto = () => {
    setCapturedImage(null);
    setStickers([]);
    // 카메라가 멈춰있으면 다시 시작
    if (!isStreaming) {
      startCamera();
    }
  };

  const addSticker = (emoji: string) => {
    const newSticker: Sticker = {
      id: Date.now().toString(),
      emoji,
      x: 150,
      y: 100,
      size: 60,
    };
    setStickers([...stickers, newSticker]);
  };

  const handleStickerMouseDown = (e: React.MouseEvent, stickerId: string) => {
    e.preventDefault();
    const sticker = stickers.find(s => s.id === stickerId);
    if (sticker && videoContainerRef.current) {
      const rect = videoContainerRef.current.getBoundingClientRect();
      let mouseX = e.clientX - rect.left;

      // 좌우반전 시 마우스 위치를 반전
      if (isMirrored) {
        mouseX = rect.width - mouseX;
      }

      setDraggingSticker(stickerId);
      setDragOffset({
        x: mouseX - sticker.x,
        y: e.clientY - rect.top - sticker.y,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggingSticker && videoContainerRef.current) {
      const rect = videoContainerRef.current.getBoundingClientRect();
      let mouseX = e.clientX - rect.left;

      // 좌우반전 시 마우스 위치를 반전
      if (isMirrored) {
        mouseX = rect.width - mouseX;
      }

      const x = mouseX - dragOffset.x;
      const y = e.clientY - rect.top - dragOffset.y;

      setStickers(stickers.map(s =>
        s.id === draggingSticker
          ? { ...s, x: Math.max(0, Math.min(x, rect.width - s.size)), y: Math.max(0, Math.min(y, rect.height - s.size)) }
          : s
      ));
    }
  };

  const handleMouseUp = () => {
    setDraggingSticker(null);
  };

  const removeSticker = (stickerId: string) => {
    setStickers(stickers.filter(s => s.id !== stickerId));
  };

  const filters: { value: Filter; label: string; emoji: string }[] = [
    { value: 'none', label: '없음', emoji: '🎨' },
    { value: 'grayscale', label: '흑백', emoji: '⚫' },
    { value: 'sepia', label: '세피아', emoji: '🟤' },
    { value: 'blur', label: '블러', emoji: '🌫️' },
    { value: 'brightness', label: '밝게', emoji: '☀️' },
    { value: 'contrast', label: '대비', emoji: '🌓' },
    { value: 'hue-rotate', label: '색상변경', emoji: '🌈' },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-3xl shadow-2xl p-6 md:p-8">
        {/* 카메라/사진 영역 */}
        <div
          ref={videoContainerRef}
          className="relative aspect-video bg-black rounded-2xl overflow-hidden mb-6"
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {!capturedImage ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
                style={{
                  filter: getFilterStyle(selectedFilter),
                  transform: isMirrored ? 'scaleX(-1)' : 'none'
                }}
              />
              {/* 스티커 오버레이 */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  transform: isMirrored ? 'scaleX(-1)' : 'none'
                }}
              >
                {stickers.map((sticker) => (
                  <div
                    key={sticker.id}
                    className="absolute cursor-move group pointer-events-auto"
                    style={{
                      left: `${sticker.x}px`,
                      top: `${sticker.y}px`,
                      fontSize: `${sticker.size}px`,
                      userSelect: 'none',
                      transform: isMirrored ? 'scaleX(-1)' : 'none'
                    }}
                    onMouseDown={(e) => handleStickerMouseDown(e, sticker.id)}
                  >
                    {sticker.emoji}
                    <button
                      onClick={() => removeSticker(sticker.id)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              {countdown !== null && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-9xl font-bold text-white animate-pulse drop-shadow-[0_0_20px_rgba(0,0,0,0.8)]">
                    {countdown === 0 ? '📸' : countdown}
                  </div>
                </div>
              )}
            </>
          ) : (
            <img
              src={capturedImage}
              alt="Captured"
              className="w-full h-full object-cover"
            />
          )}
          <canvas ref={canvasRef} className="hidden" />

          {/* 좌우반전 토글 버튼 */}
          {!capturedImage && (
            <button
              onClick={() => setIsMirrored(!isMirrored)}
              className="absolute top-4 right-4 bg-white bg-opacity-90 hover:bg-opacity-100 text-gray-800 px-4 py-2 rounded-full font-medium shadow-lg transition-all"
            >
              {isMirrored ? '🔄 반전됨' : '↔️ 정상'}
            </button>
          )}
        </div>

        {/* 스티커 선택 */}
        {!capturedImage && (
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-3 text-gray-800">스티커 추가</h3>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {availableStickers.map((emoji, index) => (
                <button
                  key={index}
                  onClick={() => addSticker(emoji)}
                  className="flex-shrink-0 text-3xl p-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-all hover:scale-110"
                >
                  {emoji}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              💡 스티커를 클릭하여 추가하고, 드래그하여 위치를 조정하세요
            </p>
          </div>
        )}

        {/* 필터 선택 */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-3 text-gray-800">필터 선택</h3>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {filters.map((filter) => (
              <button
                key={filter.value}
                onClick={() => setSelectedFilter(filter.value)}
                className={`flex-shrink-0 px-4 py-2 rounded-full font-medium transition-all ${
                  selectedFilter === filter.value
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg scale-105'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="mr-1">{filter.emoji}</span>
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {/* 버튼 영역 */}
        <div className="flex gap-4 justify-center flex-wrap">
          {!capturedImage ? (
            <>
              <button
                onClick={startCountdown}
                disabled={!isStreaming || countdown !== null}
                className="flex-1 max-w-xs bg-gradient-to-r from-purple-500 to-pink-500 text-white px-8 py-4 rounded-full font-bold text-lg shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:scale-105"
              >
                📸 사진 촬영
              </button>
              <button
                onClick={isStreaming ? stopCamera : startCamera}
                className="px-8 py-4 rounded-full font-bold text-lg border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-all"
              >
                {isStreaming ? '⏸️ 정지' : '▶️ 시작'}
              </button>
              {stickers.length > 0 && (
                <button
                  onClick={() => setStickers([])}
                  className="px-8 py-4 rounded-full font-bold text-lg border-2 border-red-300 text-red-700 hover:bg-red-50 transition-all"
                >
                  🗑️ 스티커 모두 삭제
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={downloadPhoto}
                className="flex-1 max-w-xs bg-gradient-to-r from-green-500 to-teal-500 text-white px-8 py-4 rounded-full font-bold text-lg shadow-lg hover:shadow-xl transition-all hover:scale-105"
              >
                💾 저장하기
              </button>
              <button
                onClick={retakePhoto}
                className="px-8 py-4 rounded-full font-bold text-lg border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-all"
              >
                🔄 다시 찍기
              </button>
            </>
          )}
        </div>
      </div>

      {/* 사용 안내 */}
      <div className="mt-6 text-center text-white">
        <p className="text-sm opacity-90">
          💡 팁: 스티커와 필터를 적용한 후 사진을 촬영하면 모두 함께 저장됩니다!
        </p>
      </div>
    </div>
  );
}
