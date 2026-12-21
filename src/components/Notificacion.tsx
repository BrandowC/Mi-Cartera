/** Aviso flotante con botón "Deshacer". */
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAviso } from '@/hooks/useAviso';
import { espacio, marca, radio } from '@/theme/theme';
import { avisar, mensajeDeError } from '@/utils/dialogos';
import { haptica } from '@/utils/haptica';
import { Texto } from './Texto';

export function Notificacion() {
  const { aviso, cerrar } = useAviso();
  const margenes = useSafeAreaInsets();

  useEffect(() => {
    if (!aviso) return;
    const reloj = setTimeout(cerrar, aviso.deshacer ? 7000 : 3000);
    return () => clearTimeout(reloj);
  }, [aviso, cerrar]);

  if (!aviso) return null;

  const deshacer = async () => {
    cerrar();
    try {
      await aviso.deshacer?.();
      haptica.exito();
    } catch (e) {
      avisar('No se pudo deshacer', mensajeDeError(e));
    }
  };

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: espacio.l, right: espacio.l, bottom: margenes.bottom + 70 }}>
      <Animated.View
        key={aviso.id}
        entering={FadeInDown}
        exiting={FadeOutDown}
        accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: 60, paddingHorizontal: espacio.l, borderRadius: radio.m, backgroundColor: marca.noche, borderWidth: 1, borderColor: marca.coral }}
      >
        <Texto color="#FFFFFF" style={{ flex: 1, paddingVertical: espacio.m }}>{aviso.mensaje}</Texto>
        {aviso.deshacer ? (
          <Pressable accessibilityRole="button" onPress={deshacer} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: espacio.m }}>
            <Texto negrita color={marca.durazno}>Deshacer</Texto>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}
