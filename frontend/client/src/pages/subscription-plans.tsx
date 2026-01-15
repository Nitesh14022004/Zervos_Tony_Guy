import type { ReactNode } from 'react';
import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Check, Crown, Shield, Sparkles, Star, ArrowRight, Mail, Phone, X, Zap, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';
import { useToast } from '@/hooks/use-toast';
import CheckoutModal from '@/components/CheckoutModal';
import CustomPlanContactModal from '@/components/CustomPlanContactModal';
import ScheduleCallModal from '@/components/ScheduleCallModal';
import ContactSupportModal from '@/components/ContactSupportModal';
import { Badge } from '@/components/ui/badge';
import { apiRequest } from '@/lib/queryClient';

interface SalonPlan {
  id: string;
  plan_id: string;
  name: string;
  tagline: string;
  icon: ReactNode;
  color: string;
  bgColor: string;
  borderColor: string;
  monthlyPrice: number;
  annualPrice: number;
  popular?: boolean;
  features: string[];
  reportsTitle?: string;
  reports?: string[];
}

interface SupabasePlan {
  id: string;
  plan_id: string;
  name: string;
  tagline: string;
  icon: string;
  color_gradient: string;
  bg_color: string;
  border_color: string;
  monthly_price: number;
  annual_price: number;
  is_popular: boolean;
  is_custom: boolean;
  features: string[];
  reports_title?: string;
  reports?: string[];
}

interface ComparisonFeature {
  category: string;
  items: {
    name: string;
    classic: boolean | string;
    pro: boolean | string;
    elite: boolean | string;
    custom: boolean | string;
  }[];
}

const comparisonFeatures: ComparisonFeature[] = [
  {
    category: 'User Access',
    items: [
      { name: 'User Logins', classic: '1 User', pro: '5 Users', elite: '10 Users', custom: 'Unlimited' },
      { name: 'Role-based Permissions', classic: false, pro: true, elite: true, custom: true },
    ],
  },
  {
    category: 'Core Features',
    items: [
      { name: 'Booking System', classic: true, pro: true, elite: true, custom: true },
      { name: 'Point of Sale (POS)', classic: true, pro: true, elite: true, custom: true },
      { name: 'Staff Management', classic: true, pro: true, elite: true, custom: true },
      { name: 'Customer Profiles', classic: true, pro: true, elite: true, custom: true },
      { name: 'Products & Services', classic: true, pro: true, elite: true, custom: true },
      { name: 'Service Packages', classic: true, pro: true, elite: true, custom: true },
    ],
  },
  {
    category: 'Communications',
    items: [
      { name: 'SMS/WhatsApp Reminders', classic: true, pro: true, elite: true, custom: true },
      { name: 'WhatsApp Notifications', classic: false, pro: true, elite: true, custom: true },
      { name: 'Marketing Campaigns', classic: false, pro: false, elite: true, custom: true },
      { name: 'Auto Birthday/Anniversary Greetings', classic: false, pro: false, elite: true, custom: true },
    ],
  },
  {
    category: 'Business Management',
    items: [
      { name: 'Loyalty & Membership System', classic: false, pro: true, elite: true, custom: true },
      { name: 'Discount & Promo Codes', classic: false, pro: true, elite: true, custom: true },
      { name: 'Review & Rating System', classic: false, pro: true, elite: true, custom: true },
      { name: 'Gift Card System', classic: false, pro: false, elite: true, custom: true },
      { name: 'Inventory Management', classic: false, pro: false, elite: true, custom: true },
      { name: 'Accounts Management', classic: false, pro: false, elite: true, custom: true },
      { name: 'HRMS (Attendance, Payroll)', classic: false, pro: false, elite: true, custom: true },
    ],
  },
  {
    category: 'Reports & Analytics',
    items: [
      { name: 'Basic Sales Reports', classic: true, pro: true, elite: true, custom: true },
      { name: 'Staff Performance Reports', classic: false, pro: true, elite: true, custom: true },
      { name: 'Financial Statements (P&L)', classic: false, pro: false, elite: true, custom: true },
      { name: 'GST Reports', classic: false, pro: false, elite: true, custom: true },
    ],
  },
  {
    category: 'Advanced Features',
    items: [
      { name: 'Custom Domain', classic: false, pro: false, elite: true, custom: true },
      { name: 'Multi-location Management', classic: false, pro: false, elite: false, custom: true },
      { name: 'White-label Solution', classic: false, pro: false, elite: false, custom: true },
      { name: 'Custom Integrations', classic: false, pro: false, elite: false, custom: true },
      { name: 'Dedicated Account Manager', classic: false, pro: false, elite: false, custom: true },
      { name: 'Priority 24/7 Support', classic: false, pro: false, elite: false, custom: true },
    ],
  },
];



export default function SubscriptionPlans() {
  const { toast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState<SalonPlan | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customContactOpen, setCustomContactOpen] = useState(false);
  const [scheduleCallOpen, setScheduleCallOpen] = useState(false);
  const [contactSupportOpen, setContactSupportOpen] = useState(false);
  const [plans, setPlans] = useState<SalonPlan[]>([]);
  const [loading, setLoading] = useState(true);

  // Icon mapping
  const getIconComponent = (iconName: string): ReactNode => {
    const icons: Record<string, ReactNode> = {
      Star: <Star className="h-6 w-6" />,
      Sparkles: <Sparkles className="h-6 w-6" />,
      Crown: <Crown className="h-6 w-6" />,
      Zap: <Zap className="h-6 w-6" />,
    };
    return icons[iconName] || <Star className="h-6 w-6" />;
  };

  // Fetch subscription plans from API
  useEffect(() => {
    const fetchPlans = async () => {
      try {
        setLoading(true);
        const response = await apiRequest('GET', '/api/subscriptions/plans');
        const data = await response.json();
        
        if (data.success && data.plans) {
          // Transform Supabase data to component format
          const transformedPlans: SalonPlan[] = data.plans.map((plan: SupabasePlan) => ({
            id: plan.plan_id,
            plan_id: plan.plan_id,
            name: plan.name,
            tagline: plan.tagline,
            icon: getIconComponent(plan.icon),
            color: plan.color_gradient,
            bgColor: plan.bg_color,
            borderColor: plan.border_color,
            monthlyPrice: plan.monthly_price,
            annualPrice: plan.annual_price,
            popular: plan.is_popular,
            features: plan.features,
            reportsTitle: plan.reports_title,
            reports: plan.reports,
          }));
          
          setPlans(transformedPlans);
          console.log('✅ Loaded', transformedPlans.length, 'subscription plans');
        }
      } catch (error) {
        console.error('❌ Error fetching subscription plans:', error);
        toast({
          title: 'Error Loading Plans',
          description: 'Failed to load subscription plans. Please refresh the page.',
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    fetchPlans();
  }, [toast]);

  const handleSelectPlan = (plan: SalonPlan) => {
    // For custom plan, show custom contact form instead of checkout
    if (plan.id === 'custom') {
      setCustomContactOpen(true);
      return;
    }
    
    setSelectedPlan(plan);
    setCheckoutOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="mb-4 flex items-center justify-center">
            <div className="rounded-full bg-gradient-to-r from-blue-500 to-purple-500 p-3">
              <Crown className="h-8 w-8 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-bold text-slate-900">
            Upgrade Your Salon Management
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Choose the perfect plan for your business. Save up to 17% with annual billing!
          </p>
        </motion.div>

        {/* Billing Cycle Toggle */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex justify-center"
        >
          <div className="inline-flex items-center gap-3 bg-white border-2 border-gray-200 rounded-2xl p-2 shadow-lg">
            <Button
              variant={billingCycle === 'monthly' ? 'default' : 'ghost'}
              onClick={() => setBillingCycle('monthly')}
              className={`rounded-xl font-semibold transition-all ${
                billingCycle === 'monthly'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Monthly
            </Button>
            <Button
              variant={billingCycle === 'annual' ? 'default' : 'ghost'}
              onClick={() => setBillingCycle('annual')}
              className={`rounded-xl font-semibold transition-all ${
                billingCycle === 'annual'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Annual
              <Badge className="ml-2 bg-green-500 text-white border-0 text-xs">Save 17%</Badge>
            </Button>
          </div>
        </motion.div>

        {/* View Mode Toggle */}
        <div className="flex justify-center gap-4">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setViewMode('cards')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
              viewMode === 'cards'
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg'
                : 'bg-white border-2 border-gray-200 text-gray-700 hover:border-blue-500'
            }`}
          >
            Plan Cards
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setViewMode('table')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
              viewMode === 'table'
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg'
                : 'bg-white border-2 border-gray-200 text-gray-700 hover:border-blue-500'
            }`}
          >
            Detailed Comparison
          </motion.button>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        )}

        {/* Plan Cards View */}
        {!loading && viewMode === 'cards' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid gap-6 md:grid-cols-3 max-w-6xl mx-auto"
          >
            {plans.map((plan, index) => {
              const price = billingCycle === 'monthly' ? plan.monthlyPrice : plan.annualPrice;
              const discount = billingCycle === 'annual' 
                ? Math.round(((plan.monthlyPrice * 12) - plan.annualPrice) / (plan.monthlyPrice * 12) * 100)
                : 0;

              return (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card
                    className={`relative flex h-full flex-col overflow-hidden border-2 ${plan.borderColor} ${
                      plan.popular ? 'shadow-2xl md:scale-105 ring-4 ring-blue-200' : 'shadow-lg'
                    } transition-all hover:shadow-2xl hover:scale-105`}
                  >
                    {plan.popular && (
                      <div className="absolute right-0 top-0 z-10">
                        <div className="rounded-bl-2xl bg-gradient-to-r from-blue-500 to-purple-500 px-4 py-2 text-xs font-bold text-white shadow-xl flex items-center gap-1">
                          <Zap className="h-3 w-3" />
                          MOST POPULAR
                        </div>
                      </div>
                    )}
                    
                    <div className={`${plan.bgColor} p-8`}>
                      <div className={`mb-4 inline-flex rounded-2xl bg-gradient-to-r ${plan.color} p-4 text-white shadow-xl`}>
                        {plan.icon}
                      </div>
                      
                      <h3 className="mb-2 text-2xl font-bold text-slate-900">
                        {plan.name}
                      </h3>
                      <p className="text-sm text-slate-600 mb-6">
                        {plan.tagline}
                      </p>
                      
                      <div className="flex items-baseline gap-2 mb-2">
                        {plan.id === 'custom' ? (
                          <div className="flex flex-col">
                            <span className="text-2xl font-bold text-slate-900">Custom Pricing</span>
                            <span className="text-sm text-slate-600">Tailored to your needs</span>
                          </div>
                        ) : (
                          <>
                            <span className="text-4xl font-bold text-slate-900">₹{price.toLocaleString()}</span>
                            <span className="text-slate-600">/ {billingCycle === 'monthly' ? 'month' : 'year'}</span>
                          </>
                        )}
                      </div>
                      
                      {billingCycle === 'annual' && discount > 0 && plan.id !== 'custom' && (
                        <div className="flex items-center gap-2">
                          <Badge className="bg-green-500 text-white border-0">
                            <TrendingUp className="h-3 w-3 mr-1" />
                            Save {discount}%
                          </Badge>
                          <span className="text-xs text-slate-500 line-through">
                            ₹{(plan.monthlyPrice * 12).toLocaleString()}/year
                          </span>
                        </div>
                      )}
                    </div>
                    
                    <div className="flex flex-1 flex-col p-6">
                      <Button
                        onClick={() => handleSelectPlan(plan)}
                        size="lg"
                        className={`w-full mb-6 bg-gradient-to-r ${plan.color} text-white shadow-lg transition-all hover:shadow-xl hover:scale-105`}
                      >
                        {plan.id === 'custom' ? (
                          <>
                            <Mail className="mr-2 h-5 w-5" />
                            Contact Sales
                          </>
                        ) : (
                          <>
                            Upgrade Now
                            <ArrowRight className="ml-2 h-5 w-5" />
                          </>
                        )}
                      </Button>
                      
                      <div className="space-y-6 flex-1">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                            Key Features
                          </p>
                          <ul className="space-y-2.5 max-h-64 overflow-y-auto pr-2">
                            {plan.features.slice(0, 8).map((feature, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                                <Check className={`mt-0.5 h-4 w-4 flex-shrink-0 ${
                                  plan.id === 'custom' ? 'text-indigo-600' :
                                  plan.id === 'elite' ? 'text-amber-600' :
                                  plan.id === 'pro' ? 'text-blue-600' : 
                                  'text-slate-600'
                                }`} />
                                <span>{feature}</span>
                              </li>
                            ))}
                            {plan.features.length > 8 && (
                              <li className="text-xs text-slate-500 italic pl-6">
                                + {plan.features.length - 8} more features
                              </li>
                            )}
                          </ul>
                        </div>

                        {plan.reports && plan.reports.length > 0 && (
                          <div className="pt-4 border-t border-gray-200">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                              {plan.reportsTitle || 'Reports'}
                            </p>
                            <ul className="space-y-2">
                              {plan.reports.map((report, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                                  <Check className={`mt-0.5 h-4 w-4 flex-shrink-0 ${
                                    plan.id === 'pro' ? 'text-blue-600' : 
                                    plan.id === 'elite' ? 'text-amber-600' : 
                                    'text-slate-600'
                                  }`} />
                                  <span>{report}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* Comparison Table View */}
        {viewMode === 'table' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-8"
          >
            {comparisonFeatures.map((section, sectionIdx) => (
              <motion.div
                key={section.category}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: sectionIdx * 0.1 }}
                className="overflow-x-auto"
              >
                <Card className="bg-white">
                  <div className="p-6">
                    <h3 className="mb-6 text-2xl font-bold text-slate-900">
                      {section.category}
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b-2 border-slate-200">
                            <th className="px-4 py-4 text-left font-semibold text-slate-900 w-1/3">
                              Feature
                            </th>
                            {plans.map((plan) => {
                              const price = billingCycle === 'monthly' ? plan.monthlyPrice : plan.annualPrice;
                              return (
                                <th
                                  key={plan.id}
                                  className={`px-4 py-4 text-center font-semibold ${
                                    plan.popular ? 'bg-blue-50' : ''
                                  }`}
                                >
                                  <div className="flex flex-col items-center gap-2">
                                    <div className={`inline-flex rounded-full bg-gradient-to-r ${plan.color} p-2 text-white`}>
                                      {plan.icon}
                                    </div>
                                    <div>
                                      <p className="font-bold text-slate-900">{plan.name}</p>
                                      <p className="text-xs text-slate-600">
                                        {plan.id === 'custom' ? 'Custom' : `₹${price.toLocaleString()}/${billingCycle === 'monthly' ? 'mo' : 'yr'}`}
                                      </p>
                                    </div>
                                  </div>
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {section.items.map((item, itemIdx) => (
                            <tr
                              key={item.name}
                              className={`border-b border-slate-100 transition-colors hover:bg-slate-50 ${
                                itemIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'
                              }`}
                            >
                              <td className="px-4 py-4 font-medium text-slate-900">
                                {item.name}
                              </td>
                              {plans.map((plan) => {
                                const value = item[plan.id as keyof typeof item];
                                return (
                                  <td
                                    key={plan.id}
                                    className={`px-4 py-4 text-center ${
                                      plan.popular ? 'bg-blue-50' : ''
                                    }`}
                                  >
                                    {typeof value === 'boolean' ? (
                                      value ? (
                                        <motion.div
                                          initial={{ scale: 0 }}
                                          animate={{ scale: 1 }}
                                          className="flex justify-center"
                                        >
                                          <Check className={`h-6 w-6 ${
                                            plan.id === 'custom' ? 'text-indigo-600' :
                                            plan.id === 'elite' ? 'text-amber-600' : 
                                            plan.id === 'pro' ? 'text-blue-600' : 
                                            'text-slate-600'
                                          }`} />
                                        </motion.div>
                                      ) : (
                                        <motion.div
                                          initial={{ scale: 0 }}
                                          animate={{ scale: 1 }}
                                          className="flex justify-center"
                                        >
                                          <X className="h-6 w-6 text-slate-300" />
                                        </motion.div>
                                      )
                                    ) : (
                                      <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-900">
                                        {value}
                                      </span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* CTA Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="grid gap-6 md:grid-cols-2"
        >
          <Card className="bg-gradient-to-br from-blue-50 to-purple-50 p-8 border-2 border-blue-200 hover:shadow-xl transition-all">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-full bg-blue-500 p-3">
                <Phone className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                Need Help Choosing?
              </h3>
            </div>
            <p className="mb-6 text-slate-600">
              Our team is here to help you find the perfect plan for your business needs. Get personalized recommendations.
            </p>
            <Button 
              onClick={() => setScheduleCallOpen(true)}
              className="bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:shadow-lg"
            >
              <Phone className="mr-2 h-4 w-4" />
              Schedule a Call
            </Button>
          </Card>
          
          <Card className="bg-gradient-to-br from-purple-50 to-pink-50 p-8 border-2 border-purple-200 hover:shadow-xl transition-all">
            <div className="mb-4 flex items-start gap-3">
              <div className="rounded-full bg-purple-500 p-3">
                <Mail className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                Questions?
              </h3>
            </div>
            <p className="mb-6 text-slate-600">
              Have questions about our plans? Our support team is ready to help you make the right choice.
            </p>
            <Button 
              onClick={() => setContactSupportOpen(true)}
              className="bg-gradient-to-r from-purple-600 to-purple-700 text-white hover:shadow-lg"
            >
              <Mail className="mr-2 h-4 w-4" />
              Contact Support
            </Button>
          </Card>
        </motion.div>
      </div>

      {/* Checkout Modal */}
      {selectedPlan && (
        <CheckoutModal
          isOpen={checkoutOpen}
          onClose={() => {
            setCheckoutOpen(false);
            setSelectedPlan(null);
          }}
          plan={selectedPlan}
          billingCycle={billingCycle}
        />
      )}

      {/* Custom Plan Contact Modal */}
      <CustomPlanContactModal
        open={customContactOpen}
        onClose={() => setCustomContactOpen(false)}
      />

      {/* Schedule Call Modal */}
      <ScheduleCallModal
        open={scheduleCallOpen}
        onClose={() => setScheduleCallOpen(false)}
      />

      {/* Contact Support Modal */}
      <ContactSupportModal
        open={contactSupportOpen}
        onClose={() => setContactSupportOpen(false)}
      />
    </DashboardLayout>
  );
}
