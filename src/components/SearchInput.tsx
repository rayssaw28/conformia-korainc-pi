import { responsiveFontSize } from '@/constants/responsive';
import { Search } from 'lucide-react-native';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

type SearchInputProps = TextInputProps & {
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export function SearchInput({
  containerStyle,
  inputStyle,
  placeholderTextColor = '#94A3B8',
  ...props
}: SearchInputProps) {
  return (
    <View style={[styles.container, containerStyle]}>
      <Search color="#64748B" size={18} strokeWidth={2.2} />
      <TextInput
        {...props}
        placeholderTextColor={placeholderTextColor}
        style={[styles.input, inputStyle]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    color: '#0F172A',
    fontSize: responsiveFontSize(14),
  },
});
