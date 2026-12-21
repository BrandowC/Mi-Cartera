import { createElement, useEffect, useRef, type CSSProperties } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Asset } from 'expo-asset';
import { marca } from '@/theme/theme';

const VERTICAL = require('../../assets/fondo-login.mp4');
const HORIZONTAL = require('../../assets/fondo-login-ancho.mp4');
const FOTO = require('../../assets/fondo-login.jpg');

const uri = (recurso: number) => Asset.fromModule(recurso).uri;

const LLENAR: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  // Es solo decoración: tocarlo no hace nada.
  pointerEvents: 'none',
};

/** Versión web: un <video> que se reproduce solo, sin sonido ni controles, detrás del formulario. */
export function FondoVideo() {
  const { width, height } = useWindowDimensions();
  const video = useRef<HTMLVideoElement>(null);
  const fuente = uri(width > height ? HORIZONTAL : VERTICAL);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    // iPhone solo deja arrancar solo un video mudo y "dentro de la página" (sin pantalla completa).
    v.muted = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    const arrancar = () => {
      if (v.paused) v.play().catch(() => undefined);
    };
    arrancar();
    // Con el ahorro de batería el iPhone no deja arrancar hasta que se toque la pantalla.
    document.addEventListener('touchend', arrancar);
    document.addEventListener('click', arrancar);
    document.addEventListener('visibilitychange', arrancar);
    return () => {
      document.removeEventListener('touchend', arrancar);
      document.removeEventListener('click', arrancar);
      document.removeEventListener('visibilitychange', arrancar);
    };
  }, [fuente]);

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: marca.noche, overflow: 'hidden' }}>
      {createElement('video', {
        ref: video,
        key: fuente,
        src: fuente,
        poster: uri(FOTO),
        autoPlay: true,
        muted: true,
        loop: true,
        playsInline: true,
        controls: false,
        disablePictureInPicture: true,
        preload: 'auto',
        'aria-hidden': true,
        tabIndex: -1,
        style: LLENAR,
      })}
    </View>
  );
}
