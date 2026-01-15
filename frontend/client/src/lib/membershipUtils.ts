/**
 * Membership Benefits Utility Functions
 * Handles parsing and applying membership benefits for customers
 */

export interface MembershipBenefit {
  type: 'discount' | 'free_service' | 'priority_booking' | 'consultation' | 'points' | 'addon' | 'birthday' | 'anniversary';
  value: string | number | boolean;
  description: string;
}

export interface ParsedMembership {
  discountPercentage: number;
  welcomePoints: number;
  hasPriorityBooking: boolean;
  freeConsultations: number | 'unlimited';
  freeAddons: number | 'unlimited';
  hasBirthdayBonus: boolean;
  hasAnniversaryBonus: boolean;
  benefits: MembershipBenefit[];
}

/**
 * Parse membership benefits from string array to structured format
 */
export function parseMembershipBenefits(benefits: string[]): MembershipBenefit[] {
  return benefits.map(benefit => {
    const lowerBenefit = benefit.toLowerCase();
    
    // Parse discount benefits
    if (lowerBenefit.includes('discount')) {
      const match = benefit.match(/(\d+)%/);
      return {
        type: 'discount',
        value: match ? parseInt(match[1]) : 0,
        description: benefit
      };
    }
    
    // Parse welcome points
    if (lowerBenefit.includes('point')) {
      const match = benefit.match(/(\d+)/);
      return {
        type: 'points',
        value: match ? parseInt(match[1]) : 0,
        description: benefit
      };
    }
    
    // Parse free services
    if (lowerBenefit.includes('free') && !lowerBenefit.includes('add-on') && !lowerBenefit.includes('addon')) {
      return {
        type: 'free_service',
        value: benefit.match(/(\d+)/)?.[1] || '1',
        description: benefit
      };
    }
    
    // Parse priority booking
    if (lowerBenefit.includes('priority') || lowerBenefit.includes('vip')) {
      return {
        type: 'priority_booking',
        value: true,
        description: benefit
      };
    }
    
    // Parse consultations
    if (lowerBenefit.includes('consultation')) {
      return {
        type: 'consultation',
        value: lowerBenefit.includes('unlimited') ? 'unlimited' : '1',
        description: benefit
      };
    }
    
    // Parse birthday bonus
    if (lowerBenefit.includes('birthday')) {
      return {
        type: 'birthday',
        value: true,
        description: benefit
      };
    }
    
    // Parse anniversary bonus
    if (lowerBenefit.includes('anniversary')) {
      return {
        type: 'anniversary',
        value: true,
        description: benefit
      };
    }
    
    // Parse add-ons
    if (lowerBenefit.includes('add-on') || lowerBenefit.includes('addon')) {
      return {
        type: 'addon',
        value: lowerBenefit.includes('unlimited') ? 'unlimited' : benefit.match(/(\d+)/)?.[1] || '0',
        description: benefit
      };
    }
    
    return {
      type: 'discount',
      value: 0,
      description: benefit
    };
  });
}

/**
 * Extract structured information from membership benefits
 */
export function extractMembershipDetails(benefits: string[]): ParsedMembership {
  const parsedBenefits = parseMembershipBenefits(benefits);
  
  const discountBenefit = parsedBenefits.find(b => b.type === 'discount');
  const pointsBenefit = parsedBenefits.find(b => b.type === 'points');
  const priorityBenefit = parsedBenefits.find(b => b.type === 'priority_booking');
  const consultationBenefit = parsedBenefits.find(b => b.type === 'consultation');
  const addonBenefit = parsedBenefits.find(b => b.type === 'addon');
  const birthdayBenefit = parsedBenefits.find(b => b.type === 'birthday');
  const anniversaryBenefit = parsedBenefits.find(b => b.type === 'anniversary');
  
  return {
    discountPercentage: typeof discountBenefit?.value === 'number' ? discountBenefit.value : 0,
    welcomePoints: typeof pointsBenefit?.value === 'number' ? pointsBenefit.value : 0,
    hasPriorityBooking: priorityBenefit?.value === true,
    freeConsultations: consultationBenefit?.value === 'unlimited' ? 'unlimited' : 
                       typeof consultationBenefit?.value === 'string' ? parseInt(consultationBenefit.value) : 0,
    freeAddons: addonBenefit?.value === 'unlimited' ? 'unlimited' : 
                typeof addonBenefit?.value === 'string' ? parseInt(addonBenefit.value) : 0,
    hasBirthdayBonus: birthdayBenefit?.value === true,
    hasAnniversaryBonus: anniversaryBenefit?.value === true,
    benefits: parsedBenefits,
  };
}

/**
 * Calculate discount amount for a cart total
 */
export function calculateMembershipDiscount(
  cartTotal: number,
  membershipDiscountPercentage: number
): { discountAmount: number; finalTotal: number } {
  const discountAmount = Math.round((cartTotal * membershipDiscountPercentage) / 100);
  const finalTotal = cartTotal - discountAmount;
  
  return { discountAmount, finalTotal };
}

/**
 * Check if membership is active and valid
 */
export function isMembershipActive(expiryDate: string | Date): boolean {
  const expiry = typeof expiryDate === 'string' ? new Date(expiryDate) : expiryDate;
  const now = new Date();
  return expiry > now;
}

/**
 * Get days remaining until membership expires
 */
export function getDaysRemaining(expiryDate: string | Date): number {
  const expiry = typeof expiryDate === 'string' ? new Date(expiryDate) : expiryDate;
  const now = new Date();
  const diffTime = expiry.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

/**
 * Format membership duration
 */
export function formatDuration(days: number): string {
  if (days >= 365) {
    const years = Math.floor(days / 365);
    return `${years} year${years > 1 ? 's' : ''}`;
  } else if (days >= 30) {
    const months = Math.floor(days / 30);
    return `${months} month${months > 1 ? 's' : ''}`;
  } else {
    return `${days} day${days > 1 ? 's' : ''}`;
  }
}

/**
 * Check if today is customer's birthday
 */
export function isBirthday(dateOfBirth: string | Date | null): boolean {
  if (!dateOfBirth) return false;
  
  const dob = typeof dateOfBirth === 'string' ? new Date(dateOfBirth) : dateOfBirth;
  const today = new Date();
  
  return dob.getMonth() === today.getMonth() && dob.getDate() === today.getDate();
}

/**
 * Check if today is customer's anniversary (membership start date)
 */
export function isAnniversary(startDate: string | Date): boolean {
  const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
  const today = new Date();
  
  return start.getMonth() === today.getMonth() && start.getDate() === today.getDate();
}

/**
 * Apply all membership benefits to a transaction
 */
export interface TransactionWithBenefits {
  originalTotal: number;
  discountAmount: number;
  finalTotal: number;
  pointsEarned: number;
  benefitsApplied: string[];
}

export function applyMembershipBenefits(
  cartTotal: number,
  membership: ParsedMembership,
  customerInfo: {
    dateOfBirth?: string | Date | null;
    membershipStartDate: string | Date;
    currentPoints: number;
  }
): TransactionWithBenefits {
  let discountAmount = 0;
  let pointsBonus = 0;
  const benefitsApplied: string[] = [];
  
  // Apply percentage discount
  if (membership.discountPercentage > 0) {
    discountAmount = Math.round((cartTotal * membership.discountPercentage) / 100);
    benefitsApplied.push(`${membership.discountPercentage}% discount`);
  }
  
  // Apply birthday bonus (extra 5% discount or bonus points)
  if (membership.hasBirthdayBonus && customerInfo.dateOfBirth && isBirthday(customerInfo.dateOfBirth)) {
    const birthdayDiscount = Math.round((cartTotal * 5) / 100);
    discountAmount += birthdayDiscount;
    pointsBonus += 100;
    benefitsApplied.push('Birthday bonus');
  }
  
  // Apply anniversary bonus
  if (membership.hasAnniversaryBonus && isAnniversary(customerInfo.membershipStartDate)) {
    pointsBonus += 200;
    benefitsApplied.push('Anniversary bonus');
  }
  
  const finalTotal = cartTotal - discountAmount;
  const pointsEarned = Math.floor(finalTotal / 100) + pointsBonus + membership.welcomePoints;
  
  return {
    originalTotal: cartTotal,
    discountAmount,
    finalTotal,
    pointsEarned,
    benefitsApplied,
  };
}

/**
 * Get membership tier color scheme
 */
export function getMembershipColor(planName: string): string {
  const lowerName = planName.toLowerCase();
  
  if (lowerName.includes('platinum') || lowerName.includes('elite')) {
    return 'from-slate-700 to-slate-900';
  } else if (lowerName.includes('gold')) {
    return 'from-amber-500 to-orange-500';
  } else if (lowerName.includes('silver') || lowerName.includes('premium')) {
    return 'from-purple-500 to-pink-500';
  } else if (lowerName.includes('basic') || lowerName.includes('bronze')) {
    return 'from-blue-500 to-cyan-500';
  }
  
  return 'from-gray-500 to-gray-700';
}
