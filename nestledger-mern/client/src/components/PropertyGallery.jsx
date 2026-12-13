import { useState, useRef } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Navigation, Keyboard, A11y } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import { useReducedMotion } from "framer-motion";
import { pictures, Photo, isDemo } from "./PropertyCard";
export default function Gallery({ p }) {
  const [active, set] = useState(0),
    [paused, pause] = useState(false),
    swiper = useRef(),
    box = useRef(),
    reduced = useReducedMotion(),
    urls = pictures(p);
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else box.current.requestFullscreen?.();
  }
  return (
    <figure
      ref={box}
      className="gallery"
      style={{ viewTransitionName: "listing-photo" }}
    >
      <Swiper
        modules={[Navigation, Autoplay, Keyboard, A11y]}
        navigation
        keyboard
        rewind
        speed={reduced ? 0 : 800}
        onSwiper={(s) => (swiper.current = s)}
        onSlideChange={(s) => set(s.activeIndex)}
        autoplay={
          !reduced && urls.length > 1
            ? {
                delay: 4600,
                pauseOnMouseEnter: true,
                disableOnInteraction: false,
              }
            : false
        }
      >
        {urls.map((url, i) => (
          <SwiperSlide key={url}>
            <Photo
              sizes="95vw"
              loading={i ? "lazy" : "eager"}
              src={url}
              alt={p.title + " " + (i + 1)}
            />
          </SwiperSlide>
        ))}
      </Swiper>
      {p.roomNames && (
        <div className="row">
          {p.roomNames
            .split(",")
            .slice(0, urls.length)
            .map(
              (name, i) =>
                name.trim() && (
                  <button
                    key={i}
                    className="btn"
                    aria-pressed={i === active}
                    onClick={() => swiper.current.slideTo(i)}
                  >
                    {name}
                  </button>
                ),
            )}
        </div>
      )}
      <div className="row">
        {urls.map((url, i) => (
          <button
            key={url}
            aria-pressed={active === i}
            aria-label={"Photo " + (i + 1)}
            onClick={() => swiper.current.slideTo(i)}
          >
            <Photo sizes="80px" alt="" src={url} />
          </button>
        ))}
        {document.fullscreenEnabled && (
          <button className="btn" onClick={fullscreen}>
            Fullscreen
          </button>
        )}
        {!reduced && urls.length > 1 && (
          <button
            className="btn"
            onClick={() => {
              swiper.current.autoplay[paused ? "start" : "stop"]();
              pause(!paused);
            }}
          >
            {paused ? "Play" : "Pause"}
          </button>
        )}
      </div>
      {(isDemo(p) || (!p.imageUrl && !p.images?.length)) && (
        <figcaption>
          Representative photography
          {isDemo(p)
            ? " · Fictional demo listing and contact · Approximate location"
            : ""}
        </figcaption>
      )}
    </figure>
  );
}
