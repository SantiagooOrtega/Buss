// Navigation — Easy Buss Mobile
import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Text, View } from "react-native";
import { Provider } from "react-redux";
import store from "../store";
import { COLORS } from "../constants";

import { SplashScreen }      from "../screens/SplashScreen";
import { LoginScreen }       from "../screens/LoginScreen";
import { RegisterScreen }    from "../screens/SplashScreen"; // exported from same file
import { MapScreen }         from "../screens/MapScreen";
import { RouteDetailScreen } from "../screens/RouteDetailScreen";
import { ProfileScreen }     from "../screens/ProfileScreen";

const Stack = createStackNavigator();
const Tab   = createBottomTabNavigator();

function TabIcon({ name, focused }) {
  const icons = { Inicio:"🏠", Mapa:"📍", Rutas:"🚌", Perfil:"👤" };
  return (
    <View style={{ alignItems: "center" }}>
      <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{icons[name]}</Text>
      <Text style={{ fontSize: 9, color: focused ? COLORS.primary : COLORS.textSecondary,
        marginTop: 1 }}>{name}</Text>
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, tabBarShowLabel: false,
        tabBarStyle: { backgroundColor: COLORS.white, borderTopColor: "#EEE",
          height: 60, paddingBottom: 8 } }}
    >
      <Tab.Screen name="Inicio" component={MapScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon name="Inicio" focused={focused} /> }} />
      <Tab.Screen name="Mapa" component={MapScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon name="Mapa" focused={focused} /> }} />
      <Tab.Screen name="Rutas" component={MapScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon name="Rutas" focused={focused} /> }} />
      <Tab.Screen name="Perfil" component={ProfileScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon name="Perfil" focused={focused} /> }} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  return (
    <Provider store={store}>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}
          initialRouteName="Splash">
          <Stack.Screen name="Splash"       component={SplashScreen} />
          <Stack.Screen name="Login"        component={LoginScreen} />
          <Stack.Screen name="Register"     component={RegisterScreen} />
          <Stack.Screen name="Main"         component={MainTabs} />
          <Stack.Screen name="RouteDetail"  component={RouteDetailScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </Provider>
  );
}
