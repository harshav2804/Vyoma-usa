const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');

module.exports = (env, argv) => {
  const isProd = argv.mode === 'production';

  return {
    entry: './src/index.js',
    output: {
      path: path.resolve(__dirname, 'build'),
      filename: isProd ? 'static/js/[name].[contenthash:8].js' : 'static/js/[name].js',
      assetModuleFilename: 'static/media/[name].[contenthash:8][ext]',
      publicPath: '/',
      clean: true,
    },
    resolve: { extensions: ['.js', '.jsx'] },
    module: {
      rules: [
        {
          test: /\.jsx?$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: [
                ['@babel/preset-env', { targets: 'defaults' }],
                ['@babel/preset-react', { runtime: 'automatic' }],
              ],
            },
          },
        },
        {
          test: /\.css$/,
          use: [isProd ? MiniCssExtractPlugin.loader : 'style-loader', 'css-loader'],
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: './public/index.html',
        inject: 'body',
        scriptLoading: 'defer',
        minify: isProd
          ? {
              removeComments: true,
              collapseWhitespace: true,
              minifyCSS: true,
              minifyJS: true,
            }
          : false,
      }),
      new CopyWebpackPlugin({
        patterns: [
          {
            from: 'public',
            globOptions: { ignore: ['**/index.html', '**/.gitkeep'] },
            noErrorOnMissing: true,
          },
        ],
      }),
      new webpack.DefinePlugin({
        'process.env.CONTACT_ENDPOINT': JSON.stringify(process.env.CONTACT_ENDPOINT || ''),
        'process.env.REACT_APP_API_URL': JSON.stringify(process.env.REACT_APP_API_URL || ''),
      }),
      ...(isProd ? [new MiniCssExtractPlugin({ filename: 'static/css/[name].[contenthash:8].css' })] : []),
    ],
    devServer: {
      static: { directory: path.resolve(__dirname, 'public') },
      historyApiFallback: true,
      port: 3000,
      open: false,
    },
    optimization: isProd
      ? {
          minimize: true,
          minimizer: ['...', new CssMinimizerPlugin()],
          splitChunks: {
            chunks: 'all',
            cacheGroups: {
              reactVendor: {
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                name: 'react-vendor',
                chunks: 'all',
                priority: 20,
              },
            },
          },
          runtimeChunk: 'single',
        }
      : undefined,
    devtool: isProd ? false : 'eval-cheap-module-source-map',
    performance: { hints: false },
  };
};
