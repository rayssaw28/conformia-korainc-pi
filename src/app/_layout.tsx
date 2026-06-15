import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  Montserrat_800ExtraBold,
  Montserrat_900Black,
  useFonts,
} from '@expo-google-fonts/montserrat';
import { Stack } from 'expo-router';
import { Text, TextInput, type TextInputProps, type TextProps } from 'react-native';

import '@/global.css';

const fontFamily = 'Montserrat_400Regular';

function applyDefaultFont() {
  const text = Text as typeof Text & { defaultProps?: TextProps };
  const textInput = TextInput as typeof TextInput & { defaultProps?: TextInputProps };

  text.defaultProps = text.defaultProps ?? {};
  text.defaultProps.style = [{ fontFamily }, text.defaultProps.style];

  textInput.defaultProps = textInput.defaultProps ?? {};
  textInput.defaultProps.style = [{ fontFamily }, textInput.defaultProps.style];
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
    Montserrat_900Black,
  });

  if (!fontsLoaded) return null;

  applyDefaultFont();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#F8FAFC' },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="home" />
    </Stack>
  );
}
