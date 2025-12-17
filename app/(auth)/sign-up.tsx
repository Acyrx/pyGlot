import * as React from 'react';
import { Text, TextInput, TouchableOpacity, View, Alert } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuth } from '../../providers/SupabaseAuthProvider';

export default function SignUpScreen() {
  const { signUp, loading, user } = useAuth();
  const router = useRouter();

  const [emailAddress, setEmailAddress] = React.useState('');
  const [password, setPassword] = React.useState('');

  const onSignUpPress = async () => {
    const { error } = await signUp(emailAddress, password);
    if (error) {
      Alert.alert('Error', error.message || 'Could not sign up');
    } else {
      Alert.alert('Success', 'Check your email for a confirmation link.');
      router.replace('/');
    }
  };

  return (
    <View className="flex-1 bg-gray-900 p-6">
      <View className="flex-1 justify-center">
        <Text className="mb-8 text-center text-3xl font-bold text-white">Create Account</Text>

        <View className="gap-4">
          <View>
            <Text className="mb-1 text-sm font-medium text-gray-300">Email</Text>
            <TextInput
              className="w-full rounded-lg border border-gray-700 bg-gray-800 p-4 text-white"
              autoCapitalize="none"
              value={emailAddress}
              placeholder="Enter email"
              placeholderTextColor="#9CA3AF"
              onChangeText={setEmailAddress}
            />
          </View>

          <View>
            <Text className="mb-1 text-sm font-medium text-gray-300">Password</Text>
            <TextInput
              className="w-full rounded-lg border border-gray-700 bg-gray-800 p-4 text-white"
              value={password}
              placeholder="Enter password"
              placeholderTextColor="#9CA3AF"
              secureTextEntry={true}
              onChangeText={setPassword}
            />
          </View>

          <TouchableOpacity
            className="mt-6 w-full rounded-lg bg-blue-600 p-4"
            onPress={onSignUpPress}>
            <Text className="text-center font-semibold text-white">Create Account</Text>
          </TouchableOpacity>
        </View>

        <View className="mt-6 flex-row items-center justify-center gap-2">
          <Text className="text-gray-400">Already have an account?</Text>
          <Link href="/sign-in">
            <Text className="ml-1 font-semibold text-blue-400">Sign in</Text>
          </Link>
        </View>
      </View>
    </View>
  );
}
