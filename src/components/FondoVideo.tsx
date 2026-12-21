import { useVideoPlayer, VideoView } from 'expo-video';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { marca } from '@/theme/theme';

const VERTICAL = require('../../assets/fondo-login.mp4');
const HORIZONTAL = require('../../assets/fondo-login-ancho.mp4');

/**
 * Video corto en bucle, sin sonido, que ocupa toda la pantalla. En pantallas anchas (computador)
 * se usa la versión horizontal para que no se vea ampliado. La foto se ve mientras carga.
 */
export function FondoVideo() {
  const { width, height } = useWindowDimensions();
  const player = useVideoPlayer(width > height ? HORIZONTAL : VERTICAL, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
    // En la web el navegador a veces no arranca solo: se reintenta cuando el video está listo.
    p.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay' && !p.playing) p.play();
    });
  });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: marca.noche }]}>
      <Image source={require('../../assets/fondo-login.jpg')} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <VideoView player={player} contentFit="cover" nativeControls={false} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
    </View>
  );
}
