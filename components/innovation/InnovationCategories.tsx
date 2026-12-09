import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export interface CategoryItem {
  id: string;
  name: string;
  icon: string;
  iconType: string;
  gradient: [string, string];
  desc: string;
}

export const INNOVATION_CATEGORIES: CategoryItem[] = [
  { id: 'ai', name: 'Artificial Intelligence', icon: 'robot-industrial', iconType: 'mci', gradient: ['#0055FF', '#064CC4'], desc: 'LLMs, Neural Networks, Computer Vision' },
  { id: 'ml', name: 'Machine Learning', icon: 'brain', iconType: 'mci', gradient: ['#0055FF', '#064CC4'], desc: 'Predictive Models, Analytics, AutoML' },
  { id: 'datascience', name: 'Data Science', icon: 'chart-box-outline', iconType: 'mci', gradient: ['#064CC4', '#0369A1'], desc: 'Big Data, Visualizations, Statistics' },
  { id: 'cybersecurity', name: 'Cyber Security', icon: 'shield-lock-outline', iconType: 'mci', gradient: ['#FF8000', '#A94300'], desc: 'Ethical Hacking, Network Defense, Cryptography' },
  { id: 'cloud', name: 'Cloud Computing', icon: 'cloud-tags', iconType: 'mci', gradient: ['#0055FF', '#0E7490'], desc: 'Serverless, Microservices, DevOps' },
  { id: 'iot', name: 'IoT', icon: 'chip', iconType: 'mci', gradient: ['#0055FF', '#064CC4'], desc: 'Embedded Hardware, Smart Sensors, Microcontrollers' },
  { id: 'robotics', name: 'Robotics', icon: 'robot', iconType: 'mci', gradient: ['#FF8000', '#A94300'], desc: 'Drones, Mechatronics, Autonomous Systems' },
  { id: 'electronics', name: 'Electronics', icon: 'memory', iconType: 'mci', gradient: ['#FF8000', '#BE123C'], desc: 'VLSI, Circuit Design, PCBs, Microprocessors' },
  { id: 'mechanical', name: 'Mechanical', icon: 'cog', iconType: 'mci', gradient: ['#64748B', '#334155'], desc: 'CAD, Thermal, Automotive, Manufacturing' },
  { id: 'civil', name: 'Civil', icon: 'office-building', iconType: 'mci', gradient: ['#A94300', '#451A03'], desc: 'Smart Infrastructure, Surveying, Structural' },
  { id: 'agriculture', name: 'Agriculture', icon: 'leaf', iconType: 'mci', gradient: ['#84CC16', '#4D7C0F'], desc: 'Precision Farming, Hydroponics, Agri-IoT' },
  { id: 'healthcare', name: 'Healthcare', icon: 'hospital-building', iconType: 'mci', gradient: ['#0055FF', '#064CC4'], desc: 'Telemedicine, Medical Devices, Health-Tech' },
  { id: 'smart_campus', name: 'Smart Campus', icon: 'school-outline', iconType: 'mci', gradient: ['#0055FF', '#7E22CE'], desc: 'Campus Automation, Attendance AI, Digital ID' },
  { id: 'blockchain', name: 'Blockchain', icon: 'currency-btc', iconType: 'mci', gradient: ['#F97316', '#C2410C'], desc: 'Smart Contracts, Web3, Distributed Ledgers' },
  { id: 'arvr', name: 'AR/VR', icon: 'glasses', iconType: 'mci', gradient: ['#FF8000', '#A94300'], desc: 'Spatial Computing, Virtual Labs, Metaverse' },
  { id: 'open_innovation', name: 'Open Innovation', icon: 'lightbulb-on-outline', iconType: 'mci', gradient: ['#FF8000', '#A94300'], desc: 'Cross-disciplinary Startups & Moonshots' },
  { id: 'others', name: 'Others', icon: 'hexagon-multiple-outline', iconType: 'mci', gradient: ['#475569', '#1E293B'], desc: 'General Innovations & Interdisciplinary' },
];

interface Props {
  selectedCategory: string;
  onSelectCategory: (categoryName: string) => void;
}

export default function InnovationCategories({ selectedCategory, onSelectCategory }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Explore Innovation Domains</Text>
      <Text style={styles.sectionSubtitle}>Select a technology category to filter community proposals</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {INNOVATION_CATEGORIES.map((cat) => {
          const isSelected = selectedCategory === cat.name || (selectedCategory === 'All' && cat.id === 'all');
          return (
            <TouchableOpacity
              key={cat.id}
              style={[styles.categoryCard, isSelected && styles.selectedCategoryCard]}
              onPress={() => onSelectCategory(isSelected ? 'All' : cat.name)}
              activeOpacity={0.8}
            >
              <View style={[styles.iconGradient, { backgroundColor: (cat.gradient)?.[0] }]}>
                <MaterialCommunityIcons name={cat.icon as any} size={22} color="#FFF" />
              </View>
              <Text style={styles.categoryName} numberOfLines={1}>{cat.name}</Text>
              <Text style={styles.categoryDesc} numberOfLines={2}>{cat.desc}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 2,
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    marginBottom: 14,
  },
  scrollContent: {
    paddingRight: 16,
    gap: 12,
  },
  categoryCard: {
    width: 145,
    padding: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'space-between',
  },
  selectedCategoryCard: {
    borderColor: '#0055FF',
    backgroundColor: 'rgba(0, 85, 255, 0.12)',
  },
  iconGradient: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  categoryName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 4,
  },
  categoryDesc: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.45)',
    lineHeight: 14,
  },
});
